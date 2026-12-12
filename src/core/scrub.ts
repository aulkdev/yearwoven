export interface ScrubOptions { redact?: readonly string[] }

const marker = '«redacted»'
const patterns = [
  /-----BEGIN [A-Z0-9 ]+-----[\s\S]*?(?:-----END [A-Z0-9 ]+-----|$)/gi,
  /(?:[a-z][\w+.-]{0,30}:\/\/|www\.)[^\s<>"']+/gi,
  /(?<![\w.-])[\w.-]+\.(?:com|net|org|io|dev|ai|co|app|me|info|biz|xyz)\b(?:\/[^\s<>"']*)?/gi,
  /(?<![\p{L}\p{N}_.%+-])[\p{L}\p{N}_.%+-]+@[\p{L}\p{N}_.-]+/gu,
  /(?:[a-z]:[\\/]|\\\\|~\/|\$\{?HOME\}?\/|(?<![\w/])\/)[^\s<>"']+/gi,
  /(["'])(?:[a-z]:[\\/]|\\\\|~\/|\$\{?HOME\}?\/|\/)[^"'\r\n]*\1/gi,
  /eyJ[\w-]*\.[\w-]+\.[\w-]+/g,
  /(?:sk[-_]|pk_(?:live|test)_|gh[pousr]_|github_pat_|xox[a-z]-|AIza|bearer\s+)[\w.+/=-]+|AKIA[0-9A-Z]{16}/gi,
  /(?<![\w:])(?:[\da-f]{0,4}:){2,8}(?:(?:\d{1,3}\.){3}\d{1,3}|[\da-f]{0,4})(?:%[\w.-]+)?(?![\w:])/gi,
  /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  /\+?\(?(?:\d[ ().-]*){8}\d(?:[ ().-]*\d)*/g,
  /[\w+/-]{32,}={0,2}/g,
]
const assignment = /((?:password|token|secret|api[_ -]?key)["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\\r\n])*"?|'(?:\\.|[^'\\\r\n])*'?|[^\s,;]+)/gi

export function createScrubber({ redact = [] }: ScrubOptions = {}) {
  const terms = redact.filter(Boolean).sort((a, b) => b.length - a.length)
  const checks = [...patterns, assignment]
  if (terms.length) checks.push(new RegExp(terms.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi'))

  return (text: string) => {
    // Match against the original. Replacing a phone number inside a key
    // first could leave the key's suffix exposed (or corrupt the marker).
    const ranges: { start: number; end: number }[] = []
    for (const pattern of checks) {
      let match
      while ((match = pattern.exec(text))) {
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
