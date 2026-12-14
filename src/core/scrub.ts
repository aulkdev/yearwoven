export interface ScrubOptions { redact?: readonly string[] }

const marker = '«redacted»'
const normalize = (text: string) => text.normalize('NFKC').replace(/\p{Cf}/gu, '')

// Single-segment slash commands are common in prompts. A bare slash
// needs a known root or a second segment to distinguish an absolute path.
const pathStart = /(?:(?<!\w)[a-z]:[\\/]|\\\\|~\/|\$\{?HOME\}?\/|(?<![\w/:.])\/(?=(?:home|Users|etc|var|tmp|opt|mnt)\b|[^\s/<>"']+\/[^\s<>"']))/
// A home name may contain arbitrary words. Without a separator, hide the rest of the line.
const homePath = /(?:[a-z]:[\\/]users[\\/]|\/Users\/|\/home\/)[^\\/\r\n]*/gi
// A space can be part of a directory name. Keep scanning to the next separator
// unless prose clearly introduces a separate operation or an absolute path.
const homeContinuation = /[ \t](?![ \t]*(?:then[ \t]+edit\b|and[ \t]+[\\/]))(?:(?!(?<!\S)(?:&&|\|\||[|;])[ \t])[^\\/"'\r\n])*[\\/]/iy
const ipv6 = /(?<![\w:])(?:[\da-f]{0,4}:){2,8}(?:(?:\d{1,3}\.){3}\d{1,3}|[\da-f]{0,4})(?:%[\w.-]+)?(?![\w:])/gi
const phone = /(\b(?<!\b(?:phone|mobile|tel|telephone|cell)(?:[ \t]+number)?[ \t]*(?:[:=][ \t]*)?)\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?=\s))|\+?\(?(?:\d[ ().-]*){8}\d(?:[ ().-]*\d)*/gi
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
// Stop recognizing SSH options at the destination. A remote command may
// itself take a password, even if the command line starts with ssh.
const sshCommand = /(?:^|[;&|`\r\n])[ \t]*ssh[ \t]+(?:-(?:[46AaCfGgKkMNnqsTtVvXxYy]+|[bBcDEeFIiJLlmOoQRSWw][ \t]*[\w./~@:=,-]+)[ \t]+)*$/
const sshPort = /-p(?:"\d+"|'\d+'|\d+)(?=\s|[;&|`]|$)/y
const findCommand = /(?:^|[;&|`\r\n])[ \t]*(?:[Rr]un[ \t]+)?find(?:[ \t]+(?!-)[\w./-]+)*[ \t]+$/
const pathCommand = /(?:^|[;&|`\r\n])[ \t]*(mkdir|cp|mv|cd|install|rsync|ln)[ \t]+$/i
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

// Concatenated quoted and unquoted pieces form one argument. In particular,
// two adjacent single quotes keep a PowerShell string open. If a quote never
// closes, keep the rest of the line private.
function argumentEnd(text: string, start: number) {
  let quote = ''
  let i = start
  for (; i < text.length; i++) {
    const ch = text[i]
    if (ch === '\n' || ch === '\r' || (!quote && /\s/.test(ch))) break
    // Outside quotes a backslash can introduce a quoted Windows component.
    const escape = ch === '`' || (ch === '\\' && (quote || /[ \t\\`]/.test(text[i + 1])))
    if (quote !== "'" && escape && i + 1 < text.length && !/[\r\n]/.test(text[i + 1])) i++
    else if (ch === quote) quote = ''
    else if (!quote && (ch === "'" || ch === '"')) quote = ch
  }
  return i
}

function homeEnd(text: string, start: number) {
  let end = argumentEnd(text, start)
  while (text[end - 1] !== '"' && text[end - 1] !== "'") {
    homeContinuation.lastIndex = end
    if (!homeContinuation.test(text)) break
    end = argumentEnd(text, homeContinuation.lastIndex)
  }
  return end
}

export function createScrubber(options?: ScrubOptions) {
  const identity = identityPattern(options)
  const checks = identity ? [...patterns, identity] : patterns

  return (raw: string) => {
    const text = normalize(raw)
    // Match against the same normalized line. Replacing a phone number inside
    // a key first could leave the key's suffix exposed (or corrupt the marker).
    const ranges: { start: number; end: number }[] = []
    let coveredHomeEnd = 0
    for (const pattern of checks) {
      let match
      while ((match = pattern.exec(text))) {
        // A second identity may start inside this one. Resume one Unicode character
        // after the start so the range merger sees both, even for repeated terms.
        if (pattern === identity) pattern.lastIndex = match.index + (match[0].codePointAt(0)! > 0xffff ? 2 : 1)
        if (pattern === phone && match[1]) continue // scan numbers after an ISO date separately
        if (pattern === ipv6 && !looksLikeAddress(match[0])) continue
        if (pattern === longToken && !looksLikeToken(match[0])) continue
        if (pattern === attachedPassword) {
          const value = match[1] ?? match[2] ?? match[3]
          sshPort.lastIndex = match.index
          if (sshPort.test(text) && sshCommand.test(text.slice(0, match.index))) continue
          const end = argumentEnd(text, match.index)
          if (value.length < 4 && !/^\d/.test(value) && end <= pattern.lastIndex) continue
          if (/^-print0?$/.test(match[0]) && findCommand.test(text.slice(0, match.index))) continue
          ranges.push({ start: match.index, end: Math.max(end, pattern.lastIndex) })
          continue
        }
        if (pattern === credentialFlag && match[1]) {
          const command = pathCommand.exec(text.slice(0, match.index))
          if (command && /^(?:[a-z_.-]+\/)+[a-z_.-]+\/?$/i.test(match[2])) continue
          if (command?.[1].toLowerCase() === 'mkdir' && /^[\w./-]+(?:[;&|`]|$)/.test(match[2])) continue
        }
        if (pattern === assignment && /^pass:[ \t]+$/i.test(match[1])) {
          const line = text.slice(match.index).split(/[\r\n]/, 1)[0]
          if (passStatus.test(line) && /(?:^|[\r\n])[ \t]*$/.test(text.slice(0, match.index))) continue
          // The apparent status word may precede the actual secret.
          ranges.push({ start: match.index + match[1].length, end: match.index + line.length })
          continue
        }
        if (pattern === homePath) {
          const quote = text[match.index - 1]
          const quoted = quote === '"' || quote === "'"
          const start = quoted ? match.index - 1 : match.index
          const nameEnd = homePath.lastIndex
          // Keep looking for nested multiword usernames, but scan each
          // already-covered suffix just once, even in a long PATH list.
          if (start >= coveredHomeEnd || (!quoted && nameEnd >= coveredHomeEnd)) {
            const end = quoted ? homeEnd(text, start)
              : /[\\/]/.test(text[nameEnd]) ? homeEnd(text, nameEnd) : nameEnd
            coveredHomeEnd = Math.max(coveredHomeEnd, end)
            ranges.push({ start, end })
          }
          // Resume independently of the range, including after a bare home.
          const close = quoted ? match[0].indexOf(quote) : -1
          const list = /[:;](?:[a-z]:)?$/i.exec(match[0])
          if (close >= 0) homePath.lastIndex = match.index + close + 1
          else if (list) homePath.lastIndex = match.index + list.index + 1
          else if (/[\\/]/.test(text[nameEnd])) homePath.lastIndex++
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
