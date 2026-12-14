import { mergeDigests, type Digest } from './digest.js'
import { stretchFromHistory, stretchMinutes } from './session.js'
import { addTokens } from './stats-builder.js'
import type { StatsFile } from './stats-file.js'
import type { Coverage, DailyUsage, DayAgg, ProjectAgg, RawAggregates, SessionAgg, Tokens } from './types.js'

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
    ...mergeUsage(a, b),
    ...((a.usageBySource || b.usageBySource) && {
      usageBySource: mergeRecords(a.usageBySource ?? {}, b.usageBySource ?? {}, mergeUsage),
    }),
    midnightPrompt: a.midnightPrompt || b.midnightPrompt,
  }
}

function mergeUsage(a: DailyUsage, b: DailyUsage): DailyUsage {
  return {
    ...((a.promptsByProject || b.promptsByProject) && {
      promptsByProject: sumCounts(a.promptsByProject ?? {}, b.promptsByProject ?? {}),
    }),
    ...((a.unlinkedByModel || b.unlinkedByModel) && {
      unlinkedByModel: mergeRecords(a.unlinkedByModel ?? {}, b.unlinkedByModel ?? {}, sumTokens),
    }),
  }
}

function mergeSession(a: SessionAgg, b: SessionAgg): SessionAgg {
  // The key includes the source. Keep a known label even if one log lacks it.
  const project = [a.project, b.project].sort()[0]
  // Keep the winning recording intact. The union of first/last can include
  // gaps between machines and duplicate bins must not double the stitches.
  // Compare only fields kept together. The merged prompts maximum can
  // come from another machine and would make the choice order-dependent.
  const recorded = (s: SessionAgg) => s.stretchPrompts ?? s.activity?.reduce((sum, n) => sum + n, 0) ?? -1
  const [trace] = [a, b].sort((x, y) => {
    const left = stretchMinutes(x), right = stretchMinutes(y)
    return Number(y.prompts > 0) - Number(x.prompts > 0) ||
      Number(left === undefined) - Number(right === undefined) ||
      Number(stretchFromHistory(x)) - Number(stretchFromHistory(y)) ||
      (right ?? -1) - (left ?? -1) || y.minutes - x.minutes ||
      recorded(y) - recorded(x) || (x.start ?? 'Z').localeCompare(y.start ?? 'Z') ||
      String(x.activity).localeCompare(String(y.activity)) ||
      (y.legacyPrompts ?? y.prompts) - (x.legacyPrompts ?? x.prompts)
  })
  const historyOnly = a.historyOnly && b.historyOnly
  // A gapped transcript still measures active time. Keep the largest
  // transcript total across duplicates without counting history as work.
  // Older mixed saves kept only the history dial, so their total is unknown.
  const transcriptMinutes = [a, b].filter(s => !s.historyOnly)
    .map(s => s.transcriptMinutes ?? (stretchFromHistory(s) ? undefined : s.minutes))
    .filter(n => n !== undefined)
  // Preserve a pre-dial winner's span before first and last become the union.
  const elapsedMinutes = trace.elapsedMinutes ?? (trace.start ? undefined : stretchMinutes(trace))
  return {
    source: a.source, first: Math.min(a.first, b.first), last: Math.max(a.last, b.last),
    prompts: Math.max(a.prompts, b.prompts), tools: Math.max(a.tools, b.tools),
    ...(historyOnly && { historyOnly: true }),
    ...(!historyOnly && stretchFromHistory(trace) && {
      stretchHistoryOnly: true,
      ...(transcriptMinutes.length > 0 && { transcriptMinutes: Math.max(...transcriptMinutes) }),
    }),
    ...((a.interrupts || b.interrupts) && { interrupts: Math.max(a.interrupts ?? 0, b.interrupts ?? 0) }),
    ...(trace.stretchPrompts !== undefined
      ? { stretchPrompts: trace.stretchPrompts }
      : { legacyPrompts: trace.legacyPrompts ?? trace.prompts }),
    ...(trace.start && { start: trace.start }),
    ...(trace.activity && { activity: [...trace.activity] }),
    ...(elapsedMinutes !== undefined && { elapsedMinutes }),
    minutes: trace.minutes, ...(project !== undefined && { project }),
  }
}

// Attribute shared history to the lexically first checkout. Older files lack
// per-commit line counts, so prorate only their partially shared histories.
function uniqueCommits(projects: RawAggregates['projects']) {
  const seen = new Set<string>()
  for (const label of Object.keys(projects).sort()) {
    const p = projects[label]
    const commitKeys = p.commitKeys.filter(key => {
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    if (commitKeys.length === p.commitKeys.length) continue
    const ratio = commitKeys.length / p.commitKeys.length
    const kept = { ...p, commitKeys }
    if (p.commitLines) kept.commitLines = Object.fromEntries(commitKeys.map(k => [k, p.commitLines![k]]))
    for (const field of ['added', 'deleted'] as const)
      kept[field] = kept.commitLines ? commitKeys.reduce((n, k) => n + kept.commitLines![k][field], 0) : Math.round(p[field] * ratio)
    projects[label] = kept
  }
}

function mergeProject(a: ProjectAgg, b: ProjectAgg): ProjectAgg {
  const commitKeys = union(a.commitKeys, b.commitKeys)
  const exact = (!a.commitKeys.length || !!a.commitLines) && (!b.commitKeys.length || !!b.commitLines)
  const lines = exact && commitKeys.length ? mergeRecords<{ added: number; deleted: number }>(a.commitLines ?? {}, b.commitLines ?? {}, (x, y) => ({
    added: Math.max(x.added, y.added), deleted: Math.max(x.deleted, y.deleted),
  })) : undefined
  function total(field: 'added' | 'deleted') {
    if (lines) return commitKeys.reduce((sum, key) => sum + lines[key][field], 0)
    return overlap ? Math.max(a[field], b[field]) : a[field] + b[field]
  }
  const overlap = commitKeys.length < a.commitKeys.length + b.commitKeys.length
  return {
    sessions: union(a.sessions, b.sessions), days: union(a.days, b.days), commitKeys,
    prompts: a.prompts + b.prompts, tools: a.tools + b.tools, hours: sumHours(a.hours, b.hours),
    tokensByModel: mergeRecords(a.tokensByModel, b.tokensByModel, sumTokens),
    ...(lines && { commitLines: lines }),
    added: total('added'), deleted: total('deleted'),
  }
}

function mergeCoverage(a: Coverage, b: Coverage): Coverage {
  const result: Coverage = {
    from: a.from < b.from ? a.from : b.from,
    to: a.to > b.to ? a.to : b.to,
  }
  const first = [a.transcriptFrom, b.transcriptFrom].sort()[0]
  if (first !== undefined) {
    result.transcriptFrom = first
    const last = [a, b].filter(c => c.transcriptFrom).map(c => c.transcriptTo ?? c.to).sort().at(-1)!
    if (last < result.to) result.transcriptTo = last
  }
  return result
}

export function machineIds(files: readonly Pick<StatsFile, 'machine' | 'machines'>[]) {
  return [...new Set(files.flatMap(f => f.machines ?? [f.machine]))].sort()
}

export const overlapNote = 'Overlapping sessions. Some totals may be doubled.'

export function mergeStatsFiles(files: readonly Pick<StatsFile, 'raw' | 'machine'>[]): RawAggregates {
  if (!files.length) throw new Error('Expected at least one stats file')
  const seen = new Set<string>()
  const raws = files.filter(({ raw }) => {
    if (files.length === 1) return true
    const content = JSON.stringify(raw)
    if (seen.has(content)) return false
    seen.add(content)
    return true
  }).map(({ raw, machine }) => ({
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
  if (raws.length > 1) uniqueCommits(merged.projects)
  if (collisions.size || raws.some(r => r.overlap)) merged.overlap = true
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
