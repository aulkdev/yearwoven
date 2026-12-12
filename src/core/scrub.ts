export interface ScrubOptions { redact?: readonly string[] }

const marker = '«redacted»'
const normalize = (text: string) => text.normalize('NFKC').replace(/\p{Cf}/gu, '')

// Single-segment slash commands are common in prompts. A bare slash
// needs a known root or a second segment to distinguish an absolute path.
const pathStart = /(?:(?<!\w)[a-z]:[\\/]|\\\\|~\/|\$\{?HOME\}?\/|(?<![\w/:.])\/(?=(?:home|Users|etc|var|tmp|opt|mnt)\b|[^\s/<>"']+\/[^\s<>"']))/
// A home name may contain arbitrary words. Without a separator, hide the rest of the line.
const homePath = /(?:[a-z]:[\\/]users[\\/]|\/Users\/|\/home\/)[^\\/\r\n]*/gi
const homeContinuation = /[\\/][^\s"']*(?:[ \t]+(?:\p{Lu}[\p{L}.-]*[ \t]+)*[^\s\\/"']+[\\/][^\s"']*)*/uy
const ipv6 = /(?<![\w:])(?:[\da-f]{0,4}:){2,8}(?:(?:\d{1,3}\.){3}\d{1,3}|[\da-f]{0,4})(?:%[\w.-]+)?(?![\w:])/gi
const phone = /(\b\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?=\s))|\+?\(?(?:\d[ ().-]*){8}\d(?:[ ().-]*\d)*/g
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

const credentialFlag = /(?<!\S)(?:--(?:token|password|api-key|secret)\s+|(-p)\s+(?=\S{4,}|\S*\/))("[^"\r\n]*"?|'[^'\r\n]*'?|\S+)/gi

const attachedPassword = /(?<!\S)-p(?:"([^"\r\n]*)"?|'([^'\r\n]*)'?|(\S+))/gi
const pathCommand = /(?:^|[;&|\r\n])[ \t]*(mkdir|cp|mv|cd|install|rsync|ln)[ \t]+$/i
const passStatus = /^pass:\s+(?:tests|(?:tests?|checks?|build|lint|typecheck)\s+(?:passed|completed|succeeded|ok|green|done)\b[.!]?)\s*$/i

const patterns = [
  /\bauthorization:\s*(?:basic|bearer)\s+\S+/gi,
  credentialFlag, attachedPassword,
  homePath,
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

function identityPattern({ redact = [] }: ScrubOptions = {}) {
  const terms = redact.map(normalize).filter(Boolean).sort((a, b) => b.length - a.length)
  if (!terms.length) return
  const literals = terms.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  return new RegExp('(?<![\\p{L}\\p{N}_])(?:' + literals + ')(?![\\p{L}\\p{N}_])', 'giu')
}

export function createScrubber(options?: ScrubOptions) {
  const identity = identityPattern(options)
  const checks = identity ? [...patterns, identity] : patterns

  return (raw: string) => {
    const text = normalize(raw)
    // Match against the same normalized line. Replacing a phone number inside
    // a key first could leave the key's suffix exposed (or corrupt the marker).
    const ranges: { start: number; end: number }[] = []
    for (const pattern of checks) {
      let match
      while ((match = pattern.exec(text))) {
        if (pattern === phone && match[1]) continue // scan numbers after an ISO date separately
        if (pattern === ipv6 && !looksLikeAddress(match[0])) continue
        if (pattern === longToken && !looksLikeToken(match[0])) continue
        if (pattern === attachedPassword) {
          const value = match[1] ?? match[2] ?? match[3]
          if (value.length < 4 || /^\d+$/.test(value)) continue
        }
        if (pattern === credentialFlag && match[1]) {
          const command = pathCommand.exec(text.slice(0, match.index))
          if (command && /^(?:[a-z_.-]+\/)+[a-z_.-]+\/?$/i.test(match[2])) continue
          if (command?.[1].toLowerCase() === 'mkdir' && /^[\w./-]+$/.test(match[2])) continue
        }
        if (pattern === assignment && /^pass:[ \t]+$/i.test(match[1])) {
          const line = text.slice(match.index).split(/[\r\n]/, 1)[0]
          if (passStatus.test(line)) continue
          // The apparent status word may precede the actual secret.
          ranges.push({ start: match.index + match[1].length, end: match.index + line.length })
          continue
        }
        if (pattern === homePath) {
          homeContinuation.lastIndex = homePath.lastIndex
          if (homeContinuation.test(text)) homePath.lastIndex = homeContinuation.lastIndex
          ranges.push({ start: match.index, end: homePath.lastIndex })
          continue
        }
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
