import { mergeDigests, type Digest } from './digest.js'
import { addTokens } from './stats-builder.js'
import type { StatsFile } from './stats-file.js'
import type { Coverage, DayAgg, ProjectAgg, RawAggregates, SessionAgg, Tokens } from './types.js'

function mergeRecords<T>(
  a: Record<string, T>, b: Record<string, T>, combine: (x: T, y: T, key: string) => T,
): Record<string, T> {
  // Labels and model names can be arbitrary strings, even after a JSON round trip.
  const result: Record<string, T> = Object.create(null)
  for (const [key, value] of Object.entries(a))
    result[key] = Object.hasOwn(b, key) ? combine(value, b[key], key) : structuredClone(value)
  for (const [key, value] of Object.entries(b))
    if (!Object.hasOwn(a, key)) result[key] = structuredClone(value)
  return result
}

function sumCounts<K extends string>(a: Record<K, number>, b: Record<K, number>): Record<K, number> {
  const result: Record<K, number> = Object.assign(Object.create(null), a)
  for (const key of Object.keys(b) as K[]) result[key] = (result[key] ?? 0) + b[key]
  return result
}

function sumTokens(a: Tokens, b: Tokens): Tokens {
  const result = { ...a }
  addTokens(result, b)
  return result
}

const sumHours = (a: number[], b: number[]) => a.map((n, i) => n + b[i])
const union = (a: string[], b: string[]) => [...new Set([...a, ...b])].sort()

function mergeDay(a: DayAgg, b: DayAgg): DayAgg {
  return {
    prompts: a.prompts + b.prompts, assistant: a.assistant + b.assistant,
    tools: a.tools + b.tools, interrupts: a.interrupts + b.interrupts,
    slots: (BigInt('0x' + a.slots) | BigInt('0x' + b.slots)).toString(16).padStart(24, '0'),
    minutes: a.minutes + b.minutes, sessions: union(a.sessions, b.sessions),
    tokens: sumTokens(a.tokens, b.tokens), bySource: sumCounts(a.bySource, b.bySource),
    midnightPrompt: a.midnightPrompt || b.midnightPrompt,
  }
}

function mergeSession(a: SessionAgg, b: SessionAgg): SessionAgg {
  // The key includes the source. Keep a known label even if one log lacks it.
  const project = [a.project, b.project].sort()[0]
  return {
    source: a.source, first: Math.min(a.first, b.first), last: Math.max(a.last, b.last),
    prompts: Math.max(a.prompts, b.prompts), tools: Math.max(a.tools, b.tools),
    minutes: Math.max(a.minutes, b.minutes), ...(project !== undefined && { project }),
  }
}

function mergeProject(a: ProjectAgg, b: ProjectAgg): ProjectAgg {
  const commitKeys = union(a.commitKeys, b.commitKeys)
  // Without per-commit line counts, partial overlap can only be approximated.
  const overlap = commitKeys.length < a.commitKeys.length + b.commitKeys.length
  return {
    sessions: union(a.sessions, b.sessions), days: union(a.days, b.days), commitKeys,
    prompts: a.prompts + b.prompts, tools: a.tools + b.tools, hours: sumHours(a.hours, b.hours),
    tokensByModel: mergeRecords(a.tokensByModel, b.tokensByModel, sumTokens),
    added: overlap ? Math.max(a.added, b.added) : a.added + b.added,
    deleted: overlap ? Math.max(a.deleted, b.deleted) : a.deleted + b.deleted,
  }
}

function mergeCoverage(a: Coverage, b: Coverage): Coverage {
  const result: Coverage = {
    from: a.from < b.from ? a.from : b.from,
    to: a.to > b.to ? a.to : b.to,
  }
  const first = [a.transcriptFrom, b.transcriptFrom].sort()[0]
  if (first !== undefined) result.transcriptFrom = first
  return result
}

export function mergeStatsFiles(files: readonly Pick<StatsFile, 'raw' | 'machine'>[]): RawAggregates {
  if (!files.length) throw new Error('Expected at least one stats file')
  const raws = files.map(({ raw, machine }) => ({
    ...raw, warnings: raw.warnings.map(message => `[${machine}] ${message}`),
  }))
  const collisions = new Set<string>()
  const merged = raws.reduce((a, b): RawAggregates => {
    if (a.year !== b.year) throw new Error(`Cannot merge different years (${a.year} and ${b.year})`)
    return {
      year: a.year, timeZone: a.timeZone,
      days: mergeRecords(a.days, b.days, mergeDay),
      hours: sumHours(a.hours, b.hours),
      sessions: mergeRecords(a.sessions, b.sessions, (x, y, key) => {
        collisions.add(key)
        return mergeSession(x, y)
      }),
      projects: mergeRecords(a.projects, b.projects, mergeProject),
      models: mergeRecords(a.models, b.models, (x, y) => ({
        ...sumTokens(x, y), messages: x.messages + y.messages,
      })),
      tokensBySource: mergeRecords<Record<string, Tokens>>(a.tokensBySource, b.tokensBySource,
        (x, y) => mergeRecords(x, y, sumTokens)),
      tools: sumCounts(a.tools, b.tools),
      phrases: sumCounts(a.phrases, b.phrases),
      coverage: mergeRecords(a.coverage, b.coverage, mergeCoverage),
      warnings: [...a.warnings, ...b.warnings],
    }
  })
  if (collisions.size)
    merged.warnings.push(`${collisions.size} sessions appear in more than one stats file; their per-day counts may be doubled`)
  if (raws.some(raw => raw.timeZone !== merged.timeZone))
    merged.warnings.push(`Stats files use different time zones. Keeping ${merged.timeZone}`)
  return merged
}

export function mergeRaw(a: RawAggregates, b: RawAggregates): RawAggregates {
  // Only file envelopes have machine IDs. Use positional labels for bare raws.
  return mergeStatsFiles([{ raw: a, machine: 'machine A' }, { raw: b, machine: 'machine B' }])
}

export function merge(files: readonly Digest[]): Digest
export function merge(files: readonly StatsFile[]): RawAggregates
export function merge(files: readonly (StatsFile | Digest)[]): RawAggregates | Digest
export function merge(files: readonly (StatsFile | Digest)[]) {
  if (!files.length) throw new Error('Expected at least one file')
  if (files.every(f => f.kind === 'yearwoven.digest')) return mergeDigests(files)
  if (files.every(f => f.kind === 'yearwoven.stats')) return mergeStatsFiles(files)
  throw new Error('Cannot merge stats and digests together')
}
