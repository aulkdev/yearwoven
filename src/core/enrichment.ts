import { copy, fallbackTitle, interpolate } from './copy.js'
import { guardContext, guardPublic, mentions, type GuardContext } from './public-guard.js'
import { statKeys, statValues } from './stat-values.js'
import type { Enrichment, Stats, Tiered } from './types.js'

export type { Enrichment, Tiered } from './types.js'
export interface Drop { path: string; reason: string }
export const enrichmentLimit = 256 * 1024
const emojiPattern = new RegExp('^\\p{RGI_Emoji}$', 'v')
const sensitive = [
  'health', 'medical', 'diagnosis', 'therapy', 'medication', 'legal', 'lawyer', 'lawsuit', 'divorce',
  'finance', 'financial', 'salary', 'debt', 'bank', 'employer', 'client', 'relationship', 'dating', 'pregnancy',
]

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// Bound nesting before parsing. Ignore fences and trailing prose, including any later objects.
function firstObject(raw: string) {
  if (raw.length > enrichmentLimit || new TextEncoder().encode(raw).length > enrichmentLimit)
    throw new Error('Enrichment exceeds 256 KB')
  const start = raw.indexOf('{')
  if (start < 0 || raw.lastIndexOf('[', start) > raw.lastIndexOf(']', start))
    throw new Error('Expected a top-level enrichment JSON object')
  let depth = 0, quoted = false
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i]
    if (quoted && ch === '\\') i++
    else if (ch === '"') quoted = !quoted
    else if (!quoted && (ch === '{' || ch === '[')) {
      if (++depth > 16) throw new Error('Enrichment exceeds maximum depth of 16')
    } else if (!quoted && (ch === '}' || ch === ']') && --depth === 0) {
      // Parser diagnostics may include excerpts from the private file.
      try {
        const data: unknown = JSON.parse(raw.slice(start, i + 1))
        if (record(data)) return data
      } catch {
        throw new Error('Invalid JSON in enrichment')
      }
    }
  }
  throw new Error('Expected a complete enrichment JSON object')
}

function date(value: unknown, year?: number): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
    && (year === undefined || value.startsWith(year + '-'))
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
}

export function parseEnrichment(raw: string, year?: number, paths?: Map<object, string>): {
  value: Enrichment
  dropped: Drop[]
} {
  const data = firstObject(raw)
  if (data.schemaVersion !== 1) throw new Error('Expected enrichment schemaVersion 1')
  const value: Enrichment = { schemaVersion: 1, topics: [], eras: [], rapidFire: [] }
  const dropped: Drop[] = []
  function drop(path: string, reason: string) {
    dropped.push({ path, reason })
    return undefined
  }

  function text(input: unknown, path: string, max: number, min = 1) {
    if (typeof input !== 'string') return drop(path, 'expected text')
    const clean = input.replace(/\s/gu, ' ').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/ +/g, ' ').trim()
    const length = [...clean].length
    if (length < min || length > max) return drop(path, `expected ${min}–${max} characters`)
    return clean
  }

  function line(input: unknown, path: string, max: number, stat?: string) {
    const clean = text(input, path, max)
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
    const reveal = line(input.reveal, path + '.reveal', max, stat)
    if (broad && reveal) return { public: broad, reveal }
  }

  // Keep original positions for diagnostics after rejected entries and date sorting.
  function add<T extends object>(list: T[], item: T, path: string) {
    paths?.set(item, path)
    list.push(item)
  }

  function items(key: string, cap: number, visit: (item: Record<string, unknown>, path: string) => void) {
    const list = data[key]
    if (!Array.isArray(list)) return drop(key, 'expected array')
    if (list.length > cap) drop(key, 'ignored entries after ' + cap)
    list.slice(0, cap).forEach((item: unknown, i) => {
      const path = key + '[' + i + ']'
      if (record(item)) visit(item, path)
      else drop(path, 'expected object')
    })
  }

  items('topics', 32, (item, path) => {
    const category = text(item.category, path + '.category', 48)
    const label = text(item.label, path + '.label', 48)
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
  return { value, dropped }
}

export function applyEnrichment(stats: Stats, e: Enrichment, guard: GuardContext,
  dropped: Drop[] = [], paths?: ReadonlyMap<object, string>): Enrichment {
  const values = statValues(stats, true)
  const context = guardContext(stats, e, guard.extraTerms)
  context.projectLabels.push(...guard.projectLabels)
  function safe(input: string, path: string, fallback: string) {
    let result = guardPublic(input, context)
    // Local identities are unavailable in the viewer. Check what it will actually display too.
    if (result.ok && input.includes('{')) result = guardPublic(interpolate(input, values), context)
    if (result.ok) return input
    dropped.push({ path, reason: result.reason })
    return fallback
  }
  function tier(input: Tiered, path: string, fallback: string) {
    return { public: safe(input.public, path + '.public', fallback), reveal: input.reveal }
  }
  const topics = e.topics.map((topic, i) => {
    const path = (paths?.get(topic) ?? `topics[${i}]`) + '.category'
    if (mentions(topic.category, sensitive)) {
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
  // The viewer chooses a non-duplicate rapidLines template based on transcript coverage.
  const rapidFire = e.rapidFire.map((fact, i) => ({
    stat: fact.stat, line: tier(fact.line, (paths?.get(fact) ?? `rapidFire[${i}]`) + '.line', ''),
  }))
  const result: Enrichment = { schemaVersion: 1, topics, eras, rapidFire }
  if (e.title) {
    result.title = {
      text: safe(e.title.text, 'title.text', fallbackTitle(stats)),
      why: tier(e.title.why, 'title.why', copy.why(stats)),
    }
    if (e.title.emoji) result.title.emoji = safe(e.title.emoji, 'title.emoji', copy.emoji)
  }
  if (e.growth) result.growth = tier(e.growth, 'growth', copy.growthLine(stats))
  if (e.bigOne) result.bigOne = tier(e.bigOne, 'bigOne', stats.biggestDay.date ? copy.biggest(stats.biggestDay) : '')
  return result
}
