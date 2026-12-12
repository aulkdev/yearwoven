import { validTrace } from './session.js'
import { modelNames } from './copy.js'
import { badgeNames } from './badges.js'
import { phraseKeys } from './phrases.js'
import { statKeys } from './stat-values.js'
import { sourceIds } from './types.js'
import type { Enrichment, SourceId, Stats } from './types.js'

export interface Yearbook {
  kind: 'yearwoven.yearbook'
  schemaVersion: 1
  meta: {
    year: number
    generatedAt: string
    sources: SourceId[]
    machines: number
    overlap?: boolean
    tool: string
    coverage: Stats['coverage']
    timeZone: string
  }
  stats: Stats
  enrichment?: Enrichment
}

// Only validated identifiers, dates and numbers may bypass the Public prose guard.
type Check = (input: unknown) => boolean
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const shape = (fields: Record<string, Check>): Check => v =>
  record(v) && Object.entries(fields).every(([key, valid]) => valid(v[key]))
const optional = (check: Check): Check => v => v === undefined || check(v)
const list = (check: Check, size?: number): Check => v =>
  Array.isArray(v) && (size === undefined || v.length === size) && v.every(check)
const boolean: Check = v => typeof v === 'boolean'
const text: Check = v => typeof v === 'string'
const number: Check = v => typeof v === 'number' && Number.isFinite(v) && v >= 0
const counts: Check = v => record(v) && Object.values(v).every(number)
const keys = (names: readonly string[], check: Check) => shape(Object.fromEntries(names.map(k => [k, check])))
const date: Check = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)
  && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v)
const dateOrEmpty: Check = v => v === '' || date(v)
const source: Check = v => sourceIds.some(id => id === v)
// Legacy CLI-only yearbooks can contain empty counters for inactive sources.
const bySource = (check: Check): Check => v => record(v) && keys(sourceIds, check)(v)
  && Object.entries(v).every(([key, value]) => source(key) || value === 0
    || record(value) && Object.values(value).every(n => n === 0))
const range = shape({ from: date, to: date, transcriptFrom: optional(date), transcriptTo: optional(date) })
const coverage: Check = v => record(v) && Object.keys(v).every(source) && Object.values(v).every(range)
const hour: Check = v => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 24
const tokens = keys(['input', 'output', 'cacheRead', 'cacheWrite'], number)
const tier = shape({ public: text, reveal: text })
const enrichment = shape({
  schemaVersion: v => v === 1,
  topics: list(shape({ category: text, label: text, match: list(text), count: optional(number) })),
  categoryCounts: optional(counts),
  eras: list(shape({ from: date, to: date, label: tier })),
  rapidFire: list(shape({ stat: v => typeof v === 'string' && statKeys.includes(v), line: tier })),
  title: optional(shape({ text, emoji: optional(text), why: tier })),
  growth: optional(tier), bigOne: optional(tier),
})
const stats = shape({
  activeHours: number, activeDays: number, currentStreak: number, sessions: number, agentRuns: number,
  prompts: number, toolCalls: number, interrupts: number, midnightDays: optional(number), mcpToolCalls: optional(number),
  longestStreak: shape({ days: number, from: dateOrEmpty, to: dateOrEmpty }),
  daily: v => list(number, 365)(v) || list(number, 366)(v), hours: list(number, 24), peakHours: list(hour, 2),
  months: list(number, 12), coverage,
  biggestDay: shape({ date: dateOrEmpty, prompts: number, activeMinutes: number }),
  longestSession: v => record(v) && validTrace(v) && shape({ lowerBound: optional(boolean), minutes: number, prompts: number, project: optional(text) })(v),
  bySource: bySource(keys(['sessions', 'agentRuns', 'prompts', 'share'], number)),
  models: list(shape({ name: text, family: v => typeof v === 'string' && (v === 'other' || modelNames.has(v)), tokens, messages: number })),
  tokens: v => tokens(v) && shape({ total: number })(v),
  cost: shape({ usd: number, byModel: counts, bySource: bySource(number), byProject: counts, unpriced: list(text), asOf: dateOrEmpty }),
  toolCategories: keys(['edit', 'read', 'search', 'shell', 'web', 'agent', 'other'], number),
  phrases: keys(phraseKeys, number),
  projects: list(shape({ label: text, sessions: number, cliSessions: optional(number), activeDays: number,
    prompts: number, commits: number, added: number, deleted: number, peakHour: v => v === null || hour(v), costUsd: number,
    costEstimated: optional(boolean) })),
  commits: keys(['count', 'added', 'deleted'], number),
  growth: keys(['sessionMinutes', 'autonomy', 'interruptsPerSession'], shape({ early: number, late: number })),
  badges: list(shape({ id: v => typeof v === 'string' && badgeNames.has(v),
    tier: optional(v => v === 1 || v === 2 || v === 3), value: number })),
})
const valid = shape({
  kind: v => v === 'yearwoven.yearbook', schemaVersion: v => v === 1,
  meta: shape({ year: v => typeof v === 'number' && Number.isInteger(v) && v >= 1000 && v <= 9999,
    generatedAt: text, sources: list(source), machines: number, tool: text, coverage, timeZone: text,
    overlap: optional(v => typeof v === 'boolean') }),
  stats, enrichment: optional(enrichment),
})

export function parseYearbook(input: unknown): Yearbook {
  if (!valid(input)) throw new Error('Expected a yearwoven.yearbook v1 file')
  const book = input as Yearbook
  const badges = book.stats.badges.map(b => ({ ...b, name: badgeNames.get(b.id)! }))
  return { ...book, stats: { ...book.stats, badges } }
}
