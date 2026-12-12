import { copy, fallbackTitle, interpolate } from './copy.js'
import { guardContext, guardPublic, matchingWord, type GuardContext } from './public-guard.js'
import { canonicalStat, statKeys, statValues } from './stat-values.js'
import type { Enrichment, Stats, Tiered } from './types.js'

export type { Enrichment, Tiered } from './types.js'
export interface Drop { path: string; reason: string }
export const enrichmentLimit = 256 * 1024
const emojiPattern = new RegExp('^\\p{RGI_Emoji}$', 'v')
export const sensitiveWords = [
  'health', 'medical', 'diagnosis', 'therapy', 'medication', 'legal', 'lawyer', 'lawsuit', 'divorce',
  'diagnoses', 'therapies', 'medications', 'lawyers', 'lawsuits', 'divorces',
  'finance', 'financial', 'salary', 'debt', 'bank', 'employer', 'client', 'relationship', 'dating', 'pregnancy',
  'finances', 'salaries', 'debts', 'banks', 'banking', 'employers', 'clients', 'relationships', 'pregnancies',
  'money', 'loan', 'loans', 'tax', 'taxes',
]

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// Scan one balanced candidate at a time. JSON.parse errors can quote private input.
function candidate(raw: string, start: number) {
  let depth = 0, quoted = false
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i]
    if (quoted && ch === '\\') i++
    else if (ch === '"') quoted = !quoted
    else if (!quoted && (ch === '{' || ch === '[')) {
      if (++depth > 16) throw new Error('Enrichment exceeds maximum depth of 16')
    } else if (!quoted && (ch === '}' || ch === ']') && --depth === 0) {
      try {
        const data: unknown = JSON.parse(raw.slice(start, i + 1))
        if (record(data) && Object.hasOwn(data, 'schemaVersion')) return data
      } catch {
        // Prose and placeholder examples may contain braces. Try the next opening brace.
      }
      return
    }
  }
}

function firstObject(raw: string) {
  if (raw.length > enrichmentLimit || new TextEncoder().encode(raw).length > enrichmentLimit)
    throw new Error('Enrichment exceeds 256 KB')
  const fence = /```json\s*([\s\S]*?)```/i.exec(raw)
  for (const body of fence ? [fence[1], raw] : [raw]) {
    for (const match of body.matchAll(/\{(?=\s*")/g)) {
      const data = candidate(body, match.index!)
      if (data) return data
    }
  }
  throw new Error('Expected an enrichment JSON object with schemaVersion')
}

function cleanText(input: string) {
  // Preserve a joiner only between emoji components, including modified skin tones.
  const controls = /(?<=\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*)(\u200d)(?=\p{Extended_Pictographic})|[\p{Cc}\p{Cf}]/gu
  return input.replace(/\s/gu, ' ').replace(controls, '$1').replace(/ +/g, ' ').trim()
}

function shorten(label: string, max: number) {
  const prefix = [...label].slice(0, max).join('')
  const end = prefix.lastIndexOf(' ')
  return (end > 0 ? prefix.slice(0, end) : [...prefix].slice(0, max - 1).join('')) + '…'
}

function date(value: unknown, year?: number): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
    && (year === undefined || value.startsWith(year + '-'))
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
}

export function parseEnrichment(raw: string, year?: number, paths?: Map<object, string>): {
  value: Enrichment
  dropped: Drop[]
  totals: { topics: number; eras: number; rapidFire: number }
} {
  const data = firstObject(raw)
  if (data.schemaVersion !== 1) throw new Error('Expected enrichment schemaVersion 1')
  const value: Enrichment = { schemaVersion: 1, topics: [], eras: [], rapidFire: [] }
  const dropped: Drop[] = []
  function drop(path: string, reason: string) {
    dropped.push({ path, reason })
    return undefined
  }

  function text(input: unknown, path: string, max: number, min = 1, truncate = false) {
    if (typeof input !== 'string') return drop(path, 'expected text')
    const clean = cleanText(input)
    const length = [...clean].length
    if (length > max && truncate) {
      drop(path, 'truncated')
      return shorten(clean, max)
    }
    if (length < min || length > max) return drop(path, `expected ${min}–${max} characters`)
    return clean
  }

  function line(input: unknown, path: string, max: number, stat?: string, truncate = false) {
    const clean = text(input, path, max, 1, truncate)
    if (!clean) return
    const keys = [...clean.matchAll(/\{([^{}]+)\}/g)].map(m => m[1])
    if (keys.some(key => !statKeys.includes(key))) return drop(path, 'unknown stat key')
    if (stat && (!keys.length || keys.some(key => key !== stat))) return drop(path, 'expected placeholder for declared stat')
    const rest = clean.replace(/\{[^{}]+\}/g, '')
    if (/[{}]/.test(rest)) return drop(path, 'invalid placeholder')
    if (/\p{N}/u.test(rest)) return drop(path, 'digits outside placeholders')
    return clean
  }

  function tier(input: unknown, path: string, max = 140, stat?: string): Tiered | undefined {
    if (!record(input)) return drop(path, 'expected public and reveal lines')
    const broad = line(input.public, path + '.public', max, stat)
    const reveal = line(input.reveal, path + '.reveal', max, stat, max === 48)
    if (broad && reveal) return { public: broad, reveal }
  }

  // Keep original positions for diagnostics after rejected entries and date sorting.
  function add<T extends object>(list: T[], item: T, path: string) {
    paths?.set(item, path)
    list.push(item)
  }

  const totals = { topics: 0, eras: 0, rapidFire: 0 }
  function items(key: keyof typeof totals, cap: number, visit: (item: Record<string, unknown>, path: string) => void) {
    const list = data[key]
    if (!Array.isArray(list)) return drop(key, 'expected array')
    totals[key] = list.length
    if (list.length > cap) drop(key, 'ignored entries after ' + cap)
    list.slice(0, cap).forEach((item: unknown, i) => {
      const path = key + '[' + i + ']'
      if (record(item)) visit(item, path)
      else drop(path, 'expected object')
    })
  }

  items('topics', 32, (item, path) => {
    const category = text(item.category, path + '.category', 48)
    // Allow a single digit attached to a word, never a sequence separated only by punctuation.
    if (category && /[{}]|(?<!\p{L})\p{N}(?!\p{L})|\p{N}[^\p{L}]*\p{N}/u.test(category.normalize('NFKC')))
      return drop(path + '.category', 'invalid category')
    const label = text(item.label, path + '.label', 48, 1, true)
    const keywords = item.match
    if (!Array.isArray(keywords)) return drop(path + '.match', 'expected keyword array')
    if (keywords.length > 12) drop(path + '.match', 'ignored entries after 12')
    const match = new Set<string>()
    keywords.slice(0, 12).forEach((entry: unknown, i) => {
      const word = text(entry, path + '.match[' + i + ']', 48, 3)
      if (word) match.add(word)
    })
    if (!match.size) return drop(path + '.match', 'no valid keywords')
    if (item.count !== undefined) drop(path + '.count', 'counted locally')
    if (category && label) add(value.topics, { category, label, match: [...match] }, path)
  })

  items('eras', 4, ({ from, to, label }, path) => {
    if (!date(from, year) || !date(to, year) || from.slice(0, 4) !== to.slice(0, 4) || from > to)
      return drop(path, 'expected an ISO date range within the year')
    if (value.eras.some(era => from <= era.to && to >= era.from)) return drop(path, 'overlapping era')
    const names = tier(label, path + '.label', 48)
    if (names) add(value.eras, { from, to, label: names }, path)
  })
  value.eras.sort((a, b) => a.from.localeCompare(b.from))

  items('rapidFire', 6, ({ stat, line }, path) => {
    if (typeof stat !== 'string' || !statKeys.includes(stat)) return drop(path + '.stat', 'unknown stat key')
    const lines = tier(line, path + '.line', 140, stat)
    if (lines) add(value.rapidFire, { stat, line: lines }, path)
  })

  const title = data.title
  if (record(title)) {
    const name = line(title.text, 'title.text', 40)
    const why = tier(title.why, 'title.why')
    if (name && why) {
      value.title = { text: name, why }
      if (title.emoji !== undefined) {
        if (typeof title.emoji === 'string' && emojiPattern.test(title.emoji)) value.title.emoji = title.emoji
        else drop('title.emoji', 'expected a single emoji')
      }
    }
  } else if (title !== undefined) drop('title', 'expected object')
  for (const key of ['growth', 'bigOne'] as const) {
    if (data[key] === undefined) continue
    const lines = tier(data[key], key)
    if (lines) value[key] = lines
  }
  return { value, dropped, totals }
}

export function applyEnrichment(stats: Stats, e: Enrichment, guard: GuardContext,
  dropped: Drop[] = [], paths?: ReadonlyMap<object, string>,
  onMatch?: (path: string, term: string) => void): Enrichment {
  const values = statValues(stats, true)
  const context = guardContext(stats, e, guard.extraTerms)
  context.projectLabels.push(...guard.projectLabels)
  function safe(input: string, path: string, fallback: string) {
    const report = (term: string) => onMatch?.(path, term)
    let result = guardPublic(input, context, report)
    // Local identities are unavailable in the viewer. Check what it will actually display too.
    if (result.ok && input.includes('{')) result = guardPublic(interpolate(input, values), context, report)
    if (result.ok) return input
    dropped.push({ path, reason: result.reason })
    return fallback
  }
  function tier(input: Tiered, path: string, fallback: string) {
    return { public: safe(input.public, path + '.public', fallback), reveal: input.reveal }
  }
  const topics = e.topics.map((topic, i) => {
    const path = (paths?.get(topic) ?? `topics[${i}]`) + '.category'
    const word = matchingWord(topic.category, sensitiveWords)
    if (word) {
      onMatch?.(path, word)
      dropped.push({ path, reason: 'sensitive category' })
      return { ...topic, category: 'Personal' }
    }
    return { ...topic, category: safe(topic.category, path, copy.category) }
  })
  const year = stats.biggestDay.date.slice(0, 4)
  const eras: Enrichment['eras'] = []
  e.eras.forEach((era, i) => {
    const path = paths?.get(era) ?? `eras[${i}]`
    if (year && !era.from.startsWith(year + '-')) {
      dropped.push({ path, reason: 'outside the stats year' })
      return
    }
    eras.push({ ...era, label: tier(era.label, path + '.label', copy.era(eras.length)) })
  })
  if (eras.length) {
    eras[0].from = eras[0].from.slice(0, 4) + '-01-01'
    const last = eras[eras.length - 1]
    last.to = last.to.slice(0, 4) + '-12-31'
    for (let i = 1; i < eras.length; i++) {
      const previous = eras[i - 1]
      const until = Date.parse(eras[i].from) - 86400000
      if (until - Date.parse(previous.to) <= 7 * 86400000)
        previous.to = new Date(until).toISOString().slice(0, 10)
    }
  }
  const rapidFire: Enrichment['rapidFire'] = []
  const seen = new Set<string>()
  e.rapidFire.forEach((fact, i) => {
    const path = paths?.get(fact) ?? `rapidFire[${i}]`
    const key = canonicalStat(fact.stat)
    if (!values.get(key) || seen.has(key)) {
      dropped.push({ path: path + '.stat', reason: seen.has(key) ? 'duplicate stat' : 'stat not available' })
      onMatch?.(path + '.stat', fact.stat)
      return
    }
    seen.add(key)
    rapidFire.push({ stat: fact.stat, line: tier(fact.line, path + '.line', '') })
  })
  const result: Enrichment = { schemaVersion: 1, topics, eras, rapidFire }
  if (e.title) {
    result.title = {
      text: safe(e.title.text, 'title.text', fallbackTitle(stats)),
      why: tier(e.title.why, 'title.why', ''),
    }
    if (e.title.emoji) result.title.emoji = safe(e.title.emoji, 'title.emoji', copy.emoji)
  }
  if (e.growth) result.growth = tier(e.growth, 'growth', '')
  if (e.bigOne) result.bigOne = tier(e.bigOne, 'bigOne', '')
  return result
}
