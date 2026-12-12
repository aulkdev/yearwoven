import type { Enrichment, Stats } from './types.js'

export interface GuardContext { projectLabels: string[]; extraTerms: string[] }

export function guardContext(s: Stats, e: Enrichment | undefined, hidden: string[]): GuardContext {
  return {
    projectLabels: [...new Set([
      ...s.projects.map(p => p.label), ...Object.keys(s.cost.byProject), s.longestSession.project ?? '',
    ])],
    extraTerms: [...hidden, ...(e?.topics.flatMap(t => [t.label, ...t.match]) ?? [])],
  }
}

const lookalikes = new Map<string, string>()
for (const [latin, variants] of Object.entries({
  a: 'аα', b: 'вβ', c: 'сϲ', d: 'ԁ', e: 'еε', h: 'нη', i: 'іι', j: 'ј', k: 'кκ',
  l: 'ӏ', m: 'мμ', n: 'п', o: 'оο', p: 'рρ', s: 'ѕ', t: 'тτ', v: 'ν', x: 'хχ', y: 'уυ', z: 'ζ',
})) {
  for (const variant of variants) lookalikes.set(variant, latin)
}

function fold(text: string) {
  return text.normalize('NFKC').toLowerCase().normalize('NFD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .replace(/[\p{Script=Cyrillic}\p{Script=Greek}]/gu, ch => lookalikes.get(ch) ?? ch)
}

function forms(text: string) {
  const words = text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  return { literal: text.trim(), words: ' ' + words + ' ', compact: words.replaceAll(' ', '') }
}

function matches(value: ReturnType<typeof forms>, terms: string[]) {
  return terms.some(term => {
    const needle = forms(fold(term))
    // A symbol-only label has no word tokens. Keep it hideable without matching empty terms.
    if (!needle.compact) return !!needle.literal && value.literal.includes(needle.literal)
    if ([...needle.compact].length < 5)
      return value.words.includes(needle.words)
    return value.compact.includes(needle.compact)
  })
}

export function mentions(text: string, terms: string[]) {
  return matches(forms(fold(text)), terms)
}

const url = /\bwww\.|[\p{L}\d-]+\.(?:com|net|org|io|dev|ai|co|app|me|de|uk|fr|eu|us|ca|au|info|biz|xyz|gg|sh)\b|\w+:\/\//iu
const sensitive = /diagnos|therapy|lawsuit|divorce|salary|debt|pregnan|medicat|client|employer/i
const key = /(?:\bsk[-_]|pk_(?:live|test)_|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|AIza|bearer\s+)[\w-]{6,}/i
const token = /[\w-]{32,}|[a-f\d]{24,}|(?:api[_ -]?key|token|password|secret)\s*[:=]|-----BEGIN .*PRIVATE KEY/i

export function guardPublic(text: string, ctx: GuardContext): { ok: true } | { ok: false; reason: string } {
  const value = fold(text)
  const normalized = forms(value)
  if (matches(normalized, ctx.projectLabels)) return { ok: false, reason: 'project' }
  if (matches(normalized, ctx.extraTerms) || sensitive.test(value)) return { ok: false, reason: 'topic' }
  if (value.includes('@')) return { ok: false, reason: 'email' }
  if (key.test(value) || token.test(value)) return { ok: false, reason: 'key' }
  if (url.test(value)) return { ok: false, reason: 'url' }
  if (/[\\/]/.test(value)) return { ok: false, reason: 'path' }
  if (/mcp(?:__|\s*:)/i.test(value)) return { ok: false, reason: 'tool' }
  return { ok: true }
}
