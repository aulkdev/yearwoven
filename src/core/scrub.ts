export interface ScrubOptions { redact?: readonly string[] }

const marker = '«redacted»'
const normalize = (text: string) => text.normalize('NFKC').replace(/\p{Cf}/gu, '')

// Single-segment slash commands are common in prompts. A bare slash
// needs a known root or a second segment to distinguish an absolute path.
const pathStart = /(?:(?<!\w)[a-z]:[\\/]|\\\\|~\/|\$\{?HOME\}?\/|(?<![\w/:.])\/(?=(?:home|Users|etc|var|tmp|opt|mnt)\b|[^\s/<>"']+\/[^\s<>"']))/
const ipv6 = /(?<![\w:])(?:[\da-f]{0,4}:){2,8}(?:(?:\d{1,3}\.){3}\d{1,3}|[\da-f]{0,4})(?:%[\w.-]+)?(?![\w:])/gi
const phone = /(\b\d{4}-\d{2}-\d{2}(?=\s+\d{1,2}:\d{2}))|\+?\(?(?:\d[ ().-]*){8}\d(?:[ ().-]*\d)*/g
const longToken = /[\w+/-]{32,}={0,2}/g
const assignment = /((?<![\w-])(?=[\w-]*(?:pass|pwd|token|secret|api[_ -]?key|private[_-]?key|access[_-]?key))[\w-]+(?: key)?["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\\r\n]){4,}"?|'(?:\\.|[^'\\\r\n]){4,}'?|(?!["'])[^\s,;]{4,})/gi

function looksLikeAddress(value: string) {
  const address = value.split('%', 1)[0]
  const groups = address.split(':').filter(Boolean)
  // Preserve compressed addresses such as ::1 and 2001:db8::1, but
  // exclude clock times and short namespace qualifiers like a::b.
  if (groups.length >= 4) return true
  if (address.includes('::') && (groups.length === 1 || groups.some(g => g.length >= 4))) return true
  return groups.some(g => g.length > 1) && groups.filter(g => /[a-f]/i.test(g)).length >= 2
}

function looksLikeToken(value: string) {
  if (/^[\da-f]{32,}$/i.test(value)) return true
  // Standard base64 can contain both / and +. Plain relative paths
  // and ordinary snake_case or kebab-case identifiers should survive.
  if (value.includes('/')) return /[+=]/.test(value)
  return /[a-z]/i.test(value) && /[\d+=]/.test(value)
}

const credentialFlag = /(?<!\S)(?:--(?:token|password|api-key|secret)|-p(?=\s+\S{4,}))\s+(?:"[^"\r\n]*"?|'[^'\r\n]*'?|\S+)/gi
// Check only the command at this flag and its complete, whitespace-delimited
// arguments. The base flag rule already ignores "-p --" (two characters).
const mkdirFlag = /(?<=(?:^|(?<!\S)(?:;|&&|\|\||\|)[ \t])[ \t]*mkdir[ \t]+)-p[ \t]+/my
const mkdirArgument = /([^ \t\r\n]+)[ \t]*/y

function isRelativeMkdir(text: string, start: number) {
  mkdirFlag.lastIndex = start
  if (!mkdirFlag.test(text)) return false
  mkdirArgument.lastIndex = mkdirFlag.lastIndex
  let match, hasPath = false
  while ((match = mkdirArgument.exec(text))) {
    const arg = match[1]
    if ([';', '&&', '||', '|'].includes(arg)) break
    if (!/^[A-Za-z0-9_.][A-Za-z0-9_./-]*$/.test(arg) || arg.split('/').includes('..')) return false
    hasPath = true
  }
  return hasPath
}

// Only parse up to the flag. Shell expansions and remote quoting make
// the end of even a one-character password ambiguous.
function databasePasswords(text: string, ranges: { start: number; end: number }[]) {
  // A find or Docker naming operand is not a command.
  // The whole operand counts, so dev-mysql or "*mysql" is a name too.
  const command = /\b(?<!(?:^|\s)(?:-iname[ \t]+|--?name[ \t]+|--name=)["']?[^\s"';|&$()<>`]*)(?:mysql|mariadb)(?:\.exe)?["']?(?=[ \t])/gi
  // Ignore redirections. Only unquoted command separators end the search.
  const word = /([;|\r\n]|(?<![<>])&(?!>))|(?:\\[^\r\n]?|"(?:\\[^\r\n]|[^"\\\r\n])*"?|'[^'\r\n]*'?|[^\s;&|<>"'\\])+/g
  const tail = /[^\r\n]*/y
  while (command.test(text)) {
    word.lastIndex = command.lastIndex
    let match
    while ((match = word.exec(text)) && !match[1]) {
      // The flag itself can be split across quotes, as in "-"pAb3.
      const arg = match[0].replace(/\\(.)|"((?:\\.|[^"\\])*)"?|'([^']*)'?/g, '$1$2$3')
      if (!/^(?:-p|--password=)./.test(arg)) continue
      tail.lastIndex = word.lastIndex
      tail.test(text)
      ranges.push({ start: match.index, end: tail.lastIndex })
      word.lastIndex = tail.lastIndex
      break
    }
    if (!match) break
    command.lastIndex = word.lastIndex
  }
}

const patterns = [
  /\bauthorization:\s*(?:basic|bearer)\s+\S+/gi,
  credentialFlag,
  // Home names and path components can contain spaces, quotes and operators.
  // Keep the entire uncertain tail private, including for bare home names.
  /["'`]?(?:[a-z]:[\\/]users[\\/]|\/Users\/|\/home\/)[^\r\n]*/gi,
  /-----BEGIN [A-Z0-9 ]+-----[\s\S]*?(?:-----END [A-Z0-9 ]+-----|$)/gi,
  /(?:[a-z][\w+.-]{0,30}:\/\/|www\.)[^\s<>"']+/gi,
  /(?<![\w.-])[\w.-]+\.(?:com|net|org|io|dev|ai|co|app|me|info|biz|xyz)\b(?:\/[^\s<>"']*)?/gi,
  /(?<![\p{L}\p{N}_.%+-])[\p{L}\p{N}_.%+-]+@[\p{L}\p{N}_.-]+/gu,
  new RegExp(pathStart.source + /[^\s<>"']+/.source, 'gi'),
  new RegExp(/(["'])/.source + pathStart.source + String.raw`[^"'\r\n]*\1`, 'gi'),
  /eyJ[\w-]*\.[\w-]+\.[\w-]+/g,
  /(?<![\p{L}\p{N}_])(?:(?:sk[-_]|pk_(?:live|test)_|gh[pousr]_|github_pat_|xox[a-z]-|AIza|bearer\s+)[\w.+/=-]+|AKIA[0-9A-Z]{16})/giu,
  ipv6, /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, phone, longToken, assignment,
]

function identityPatterns({ redact = [] }: ScrubOptions = {}) {
  // A repository identity can overlap a global one. Scan each literal independently.
  return new Set(redact.map(normalize).filter(Boolean).map(term => {
    const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp('(?<![\\p{L}\\p{N}_])' + literal + '(?![\\p{L}\\p{N}_])', 'giu')
  }))
}

export function createScrubber(options?: ScrubOptions) {
  const identities = identityPatterns(options)
  const checks = [...patterns, ...identities]

  return (raw: string) => {
    const text = normalize(raw)
    // Match against the same normalized line. Replacing a phone number inside
    // a key first could leave the key's suffix exposed (or corrupt the marker).
    const ranges: { start: number; end: number }[] = []
    databasePasswords(text, ranges)
    for (const pattern of checks) {
      let match
      while ((match = pattern.exec(text))) {
        if (pattern === credentialFlag) {
          if (isRelativeMkdir(text, match.index)) continue
          // A value that looks like another flag is still masked, but the
          // flag can carry its own secret, as in "-p --token x".
          const value = /\s(--\S)/.exec(match[0])
          if (value) pattern.lastIndex = match.index + value.index + 1
        }
        // A literal may also overlap itself. Advance by one Unicode character.
        if (identities.has(pattern)) pattern.lastIndex = match.index + (match[0].codePointAt(0)! > 0xffff ? 2 : 1)
        if (pattern === phone && match[1]) continue // ISO date before a time
        if (pattern === ipv6 && !looksLikeAddress(match[0])) continue
        if (pattern === longToken && !looksLikeToken(match[0])) continue
        const start = match.index + (pattern === assignment ? match[1].length : 0)
        ranges.push({ start, end: match.index + match[0].length })
      }
    }
    let result = '', offset = 0
    for (const { start, end } of ranges.sort((a, b) => a.start - b.start)) {
      if (start >= offset) result += text.slice(offset, start) + marker
      offset = Math.max(offset, end)
    }
    return result + text.slice(offset)
  }
}

export function scrub(text: string, options?: ScrubOptions): string {
  return createScrubber(options)(text)
}
