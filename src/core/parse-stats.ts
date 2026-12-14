import { validTrace } from './session.js'
import { sourceIds, type RawAggregates, type TokenCounts } from './types.js'

export interface StatsFile {
  kind: 'yearwoven.stats'
  schemaVersion: 1
  tool: string
  machine: string
  machines?: string[]
  generatedAt: string
  raw: RawAggregates
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

const source = (v: unknown) => sourceIds.some(id => id === v)
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0

const fields = ['input', 'output', 'cacheWrite', 'cacheRead'] as const

function validCounts(t: unknown): t is TokenCounts & Record<string, unknown> {
  return isRecord(t) && fields.every(key => count(t[key]))
    && (t.cacheWrite1h === undefined || count(t.cacheWrite1h) && count(t.cacheWrite) && t.cacheWrite1h <= t.cacheWrite)
}

function validTokens(t: unknown) {
  if (!validCounts(t)) return false
  const long = t.longContext
  if (long === undefined) return true
  if (!validCounts(long) || !fields.every(key => long[key] <= t[key])) return false
  // Both hourly and short writes in long requests must fit the corresponding totals.
  const hour = t.cacheWrite1h ?? 0, longHour = long.cacheWrite1h ?? 0
  return longHour <= hour && long.cacheWrite - longHour <= t.cacheWrite - hour
}

function tokenMap(value: unknown) {
  return isRecord(value) && Object.values(value).every(validTokens)
}

function dailyUsage(day: Record<string, unknown>, projects: Record<string, unknown>) {
  const { bySource, usageBySource } = day
  // Older CLI files contain zero-valued counters for unused sources.
  return isRecord(bySource) && Object.entries(bySource).every(([key, n]) => source(key) ? count(n) : n === 0)
    && validPool(day, projects)
    && (usageBySource === undefined || isRecord(usageBySource)
      && Object.entries(usageBySource).every(([key, pool]) => source(key) && isRecord(pool) && validPool(pool, projects)))
}

function validPool({ promptsByProject, unlinkedByModel }: Record<string, unknown>, projects: Record<string, unknown>) {
  return (promptsByProject === undefined || isRecord(promptsByProject)
    && Object.entries(promptsByProject).every(([key, n]) => Object.hasOwn(projects, key) && count(n)))
    && (unlinkedByModel === undefined || tokenMap(unlinkedByModel))
}

// Check the v1 containers and the fields that were optional during collection development.
function hasAggregates(raw: unknown): boolean {
  if (!isRecord(raw) || !isRecord(raw.projects)) return false
  const projects = raw.projects
  return Number.isInteger(raw.year) && typeof raw.timeZone === 'string'
    && Array.isArray(raw.hours) && raw.hours.length === 24 && Array.isArray(raw.warnings)
    && tokenMap(raw.models) && isRecord(raw.tokensBySource) && Object.keys(raw.tokensBySource).every(source)
    && Object.values(raw.tokensBySource).every(tokenMap)
    && Object.values(projects).every(p => isRecord(p) && tokenMap(p.tokensByModel))
    && isRecord(raw.tools) && isRecord(raw.phrases) && isRecord(raw.coverage) && Object.keys(raw.coverage).every(source)
    && isRecord(raw.days) && Object.values(raw.days).every(day => isRecord(day) && validTokens(day.tokens) && dailyUsage(day, projects)
      && typeof day.midnightPrompt === 'boolean'
      && typeof day.slots === 'string' && /^[0-9a-f]{24}$/i.test(day.slots))
    && isRecord(raw.sessions) && Object.values(raw.sessions).every(s => isRecord(s) && source(s.source)
      && (s.historyOnly === undefined || typeof s.historyOnly === 'boolean')
      && (s.stretchProject == null || typeof s.stretchProject === 'string')
      && (s.stretchHistoryOnly === undefined || typeof s.stretchHistoryOnly === 'boolean')
      && (s.transcriptMinutes === undefined || typeof s.transcriptMinutes === 'number'
        && Number.isFinite(s.transcriptMinutes) && s.transcriptMinutes >= 0)
      && (s.legacyPrompts === undefined || count(s.legacyPrompts) && count(s.prompts) && s.legacyPrompts <= s.prompts)
      && (s.stretchPrompts === undefined || count(s.stretchPrompts) && count(s.prompts) && s.stretchPrompts <= s.prompts)
      && typeof s.minutes === 'number' && validTrace(s))
}

export function rejectLegacyCache({ sessions }: RawAggregates) {
  for (const key of Object.keys(sessions)) {
    if (/^cache:\d{4}-\d{2}-\d{2}$/.test(key) && sessions[key].source === 'claude-code')
      throw new Error('This stats file was written by an older yearwoven. Run collect again on that machine.')
  }
}

export function parseStatsFile(file: unknown): StatsFile {
  if (!file || typeof file !== 'object' || !('kind' in file) || file.kind !== 'yearwoven.stats')
    throw new Error('Invalid stats file kind. Expected yearwoven.stats')
  if (!('schemaVersion' in file) || file.schemaVersion !== 1)
    throw new Error('Unsupported stats file schemaVersion. Expected 1')
  if (!('machine' in file) || typeof file.machine !== 'string'
    || ('machines' in file && (!Array.isArray(file.machines) || !file.machines.length
      || !file.machines.every(id => typeof id === 'string' && id.length)))
    || !('tool' in file) || typeof file.tool !== 'string'
    || !('generatedAt' in file) || typeof file.generatedAt !== 'string'
    || !('raw' in file) || !hasAggregates(file.raw))
    throw new Error('Incomplete yearwoven.stats file')
  const stats = file as StatsFile
  rejectLegacyCache(stats.raw)
  return { ...stats, machines: stats.machines ?? [stats.machine] }
}
