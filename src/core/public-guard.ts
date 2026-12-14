import { decodeHTMLStrict } from 'entities/decode'
import { commonWord, projectTokens } from './common-words.js'
import type { Enrichment, Stats } from './types.js'

export const sensitiveWords = [
  'health', 'medical', 'diagnosis', 'therapy', 'medication', 'legal', 'lawyer', 'lawsuit', 'divorce',
  'diagnoses', 'therapies', 'medications', 'lawyers', 'lawsuits', 'divorces',
  'finance', 'financial', 'salary', 'debt', 'bank', 'employer', 'client', 'relationship', 'dating', 'pregnancy',
  'finances', 'salaries', 'debts', 'banks', 'banking', 'employers', 'clients', 'relationships', 'pregnancies',
  'money', 'loan', 'loans', 'tax', 'taxes',
]

export interface GuardContext { projectLabels: string[]; extraTerms: string[]; noCost?: boolean }

export function guardContext(s: Stats, e: Enrichment | undefined, hidden: string[]): GuardContext {
  return {
    projectLabels: [...new Set([
      ...s.projects.map(p => p.label), ...Object.keys(s.cost.byProject), s.longestSession.project ?? '',
    ])],
    extraTerms: [...hidden, ...(e?.topics.flatMap(t => [t.label, ...t.match.filter(word => !commonWord(word))]) ?? [])],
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
    // Retain kana voicing and recompose Hangul before substring matching.
    .replace(/(?![\u3099\u309a])[\p{M}\p{Cf}]/gu, '').normalize('NFC')
    .replace(/[\p{Script=Cyrillic}\p{Script=Greek}]/gu, ch => lookalikes.get(ch) ?? ch)
}

const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u
const cjkRun = new RegExp(cjk.source + '+', 'gu')

function forms(text: string) {
  const words = text.replace(cjkRun, ' $& ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  return { literal: text.trim(), words: ' ' + words + ' ', compact: words.replaceAll(' ', '') }
}

function matchingTerm(value: ReturnType<typeof forms>, terms: string[], projects = false) {
  return terms.find(term => {
    const needle = forms(fold(term))
    // A symbol-only label has no word tokens. Keep it hideable without matching empty terms.
    if (!needle.compact) return !!needle.literal && value.literal.includes(needle.literal)
    // Short Latin words need boundaries. CJK labels can sit directly inside prose.
    const found = [...needle.compact].length < 5 && !cjk.test(needle.compact)
      ? value.words.includes(needle.words) || (projects && value.words.includes(' ' + needle.compact + ' '))
      : value.compact.includes(needle.compact)
    if (found || !projects) return found
    return projectTokens(term).some(token => [...token].length >= 4 && !commonWord(token)
      && value.words.includes(forms(fold(token)).words))
  })
}

export function mentions(text: string, terms: string[]) {
  return !!matchingTerm(forms(fold(text)), terms, true)
}

export function matchingWord(text: string, terms: string[]) {
  const words = forms(fold(text)).words
  return terms.find(term => words.includes(' ' + term + ' '))
}

const url = /\bwww\.|[\p{L}\d-]+\.(?:com|net|org|io|dev|ai|co|app|me|de|uk|fr|eu|us|ca|au|info|biz|xyz|gg|sh)\b|\w+:\/\//iu
const sensitive = /diagnos|therapy|lawsuit|divorce|salary|debt|pregnan|medicat|client|employer/i
const key = /(?:\bsk[-_]|pk_(?:live|test)_|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|AIza|bearer\s+)[\w-]{6,}/i
const token = /[\w-]{32,}|[a-f\d]{24,}|(?:api[_ -]?key|token|password|secret)\s*[:=]|-----BEGIN .*PRIVATE KEY/i

function entityForms(text: string) {
  const variants = [text]
  for (let i = 0; i < 3 && text.includes('&'); i++) {
    const decoded = decodeHTMLStrict(text)
    if (decoded === text) break
    variants.push(decoded)
    text = decoded
  }
  return variants
}

export function guardPublic(text: string, ctx: GuardContext, onMatch?: (term: string) => void): { ok: true } | { ok: false; reason: string } {
  // Compare every layer, since a literal entity name can itself be private.
  if (ctx.projectLabels.some(label => label.includes('&')) || ctx.extraTerms.some(term => term.includes('&')))
    ctx = { ...ctx, projectLabels: ctx.projectLabels.flatMap(entityForms), extraTerms: ctx.extraTerms.flatMap(entityForms) }
  for (const variant of entityForms(text)) {
    const result = check(variant, ctx, onMatch)
    if (!result.ok) return result
  }
  return { ok: true }
}

const currency = /[$€]|(?<!\p{L})(?:u\.?s\.?d|e\.?u\.?r|dollars?|euros?)(?!\p{L})/u
const pricePattern = new RegExp(String.raw`(?:${currency.source})[^\p{L}\p{N}$€]*\p{Nd}|\p{Nd}[^\p{L}\p{N}$€]*(?:${currency.source})`, 'u')

const anyCurrency = /[$€£¥]|usd|eur|dollar|euro/i

function check(text: string, ctx: GuardContext, onMatch?: (term: string) => void) {
  const value = fold(text)
  const normalized = forms(value)
  // The viewer and persisted diagnostics never receive matching terms.
  function reject(reason: string, term: string) {
    onMatch?.(term)
    return { ok: false, reason } as const
  }
  const project = matchingTerm(normalized, ctx.projectLabels, true)
  if (project) return reject('project', project)
  const topic = matchingTerm(normalized, ctx.extraTerms) ?? matchingWord(value, sensitiveWords) ?? value.match(sensitive)?.[0]
  if (topic) return reject('topic', topic)
  // Fail closed: with cost left out, any currency mention is rejected, even
  // when it can't be tied to a number ("Doll art" compacts to "dollart").
  if (ctx.noCost && (pricePattern.test(value) || anyCurrency.test(value.replace(/[^\p{L}$€£¥]/gu, '')))) return reject('price', '[redacted]')
  if (value.includes('@')) return reject('email', '@')
  if (key.test(value) || token.test(value)) return reject('key', '[redacted]')
  const link = value.match(url)
  if (link) return reject('url', link[0])
  const slash = value.match(/[\\/]/)
  if (slash) return reject('path', slash[0])
  const tool = value.match(/mcp(?:__|\s*:)/i)
  if (tool) return reject('tool', tool[0])
  return { ok: true } as const
}
