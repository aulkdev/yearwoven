export interface GuardContext { projectLabels: string[]; extraTerms: string[] }

function normalize(text: string) {
  const value = text.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '').trim()
  return value.replace(/[\p{Pd}_\s]+/gu, ' ').trim() || value
}

export function mentions(text: string, terms: string[]) {
  const value = normalize(text)
  return terms.some(term => {
    const needle = normalize(term)
    return needle !== '' && value.includes(needle)
  })
}

const sensitive = /diagnos|therapy|lawsuit|divorce|salary|debt|pregnan|medicat|client|employer/i
const key = /(?:\bsk[-_]|pk_(?:live|test)_|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|AIza|bearer\s+)[\w-]{6,}/i
const token = /[\w-]{32,}|[a-f\d]{24,}|(?:api[_ -]?key|token|password|secret)\s*[:=]|-----BEGIN .*PRIVATE KEY/i

export function guardPublic(text: string, ctx: GuardContext): { ok: true } | { ok: false; reason: string } {
  const value = text.normalize('NFKC').replace(/\p{Cf}/gu, '')
  if (mentions(value, ctx.projectLabels)) return { ok: false, reason: 'project' }
  if (mentions(value, ctx.extraTerms) || sensitive.test(value)) return { ok: false, reason: 'topic' }
  if (value.includes('@')) return { ok: false, reason: 'email' }
  if (key.test(value) || token.test(value)) return { ok: false, reason: 'key' }
  if (/\bwww\.|[\p{L}\d-]+\.[\p{L}]{2,}\b|\w+:\/\//iu.test(value)) return { ok: false, reason: 'url' }
  if (/[\\/]/.test(value)) return { ok: false, reason: 'path' }
  if (/mcp(?:__|\s*:)/i.test(value)) return { ok: false, reason: 'tool' }
  return { ok: true }
}
