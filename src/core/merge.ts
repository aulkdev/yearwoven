import { mergeDigests, type Digest } from './digest.js'
import { stretchProject, stretchFromHistory, stretchMinutes, transcriptMinutes } from './session.js'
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
  const result = structuredClone(a)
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
  const tracePrompts = (s: SessionAgg) => s.stretchPrompts ?? s.legacyPrompts ?? s.prompts
  const [trace] = [a, b].sort((x, y) => {
    const left = stretchMinutes(x), right = stretchMinutes(y)
    const xLabel = stretchProject(x) ?? '', yLabel = stretchProject(y) ?? ''
    return Number(y.prompts > 0) - Number(x.prompts > 0) ||
      Number(left === undefined) - Number(right === undefined) ||
      Number(stretchFromHistory(x)) - Number(stretchFromHistory(y)) ||
      (right ?? -1) - (left ?? -1) || y.minutes - x.minutes ||
      recorded(y) - recorded(x) || (x.start ?? 'Z').localeCompare(y.start ?? 'Z') ||
      String(x.activity).localeCompare(String(y.activity)) ||
      tracePrompts(y) - tracePrompts(x) ||
      xLabel.localeCompare(yLabel) || (xLabel < yLabel ? -1 : xLabel > yLabel ? 1 : 0)
  })
  const historyOnly = a.historyOnly && b.historyOnly
  // Even a recording ineligible for the dial can have the most active time.
  const totals = [a, b].map(transcriptMinutes).filter(n => n !== undefined)
  // Preserve a pre-dial winner's span before first and last become the union.
  const elapsedMinutes = trace.elapsedMinutes ?? (trace.start ? undefined : stretchMinutes(trace))
  return {
    source: a.source, first: Math.min(a.first, b.first), last: Math.max(a.last, b.last),
    prompts: Math.max(a.prompts, b.prompts), tools: Math.max(a.tools, b.tools),
    ...(historyOnly && { historyOnly: true }),
    ...(!historyOnly && stretchFromHistory(trace) && { stretchHistoryOnly: true }),
    ...(totals.length > 0 && { transcriptMinutes: Math.max(...totals) }),
    ...((a.interrupts || b.interrupts) && { interrupts: Math.max(a.interrupts ?? 0, b.interrupts ?? 0) }),
    ...(trace.stretchPrompts !== undefined
      ? { stretchPrompts: trace.stretchPrompts }
      : { legacyPrompts: trace.legacyPrompts ?? trace.prompts }),
    ...(stretchProject(trace) !== project && { stretchProject: stretchProject(trace) ?? null }),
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

export const cacheNote = 'Legacy Claude cache mixed with session data. Retained message counts may include cached totals.'
export const overlapNote = 'Overlapping sessions. Some totals may be doubled.'

type StatsInput = Pick<StatsFile, 'raw' | 'machine' | 'machines'>

export function mergeStatsFiles(files: readonly StatsInput[]): RawAggregates {
  return mergeStatsWithMachines(files).raw
}

// Older collectors emitted one synthetic assistant per cached model and day.
// Match the reserved Claude key and its day, leaving observed sessions intact.
function normalizeCache(file: StatsInput, notes: Set<string>): StatsInput {
  let raw: RawAggregates | undefined
  // A saved normalization warning is not a difference in recorded history.
  if (file.raw.warnings.includes(cacheNote)) {
    notes.add(cacheNote)
    raw = structuredClone(file.raw)
    raw.warnings = raw.warnings.filter(message => message !== cacheNote)
  }
  for (const [key, session] of Object.entries(file.raw.sessions)) {
    if (session.source !== 'claude-code' || session.prompts || !/^cache:\d{4}-\d{2}-\d{2}$/.test(key)) continue
    const date = key.slice(6)
    if (!file.raw.days[date]?.sessions.includes(key)) continue
    raw ??= structuredClone(file.raw)
    const day = raw.days[date]
    delete raw.sessions[key]
    day.sessions = day.sessions.filter(id => id !== key)
    const models = Object.keys(day.usageBySource?.['claude-code']?.unlinkedByModel ?? {})
    // A previous merge can mix unlabelled transcript usage into this pool.
    // History prompts also create sessions, even outside the transcript range.
    const coverage = raw.coverage['claude-code']
    const historyOnly = coverage && coverage.from <= date && date <= coverage.to &&
      (!coverage.transcriptFrom || date < coverage.transcriptFrom || date > (coverage.transcriptTo ?? coverage.to))
    if (models.length && !historyOnly && day.sessions.some(id => file.raw.sessions[id]?.source === 'claude-code')) {
      notes.add(cacheNote)
      continue
    }
    for (const name of models) {
      if (day.assistant > 0) day.assistant--
      const model = raw.models[name]
      if (model?.messages > 0) model.messages--
    }
  }
  return raw ? { ...file, raw } : file
}

// Sort object keys recursively, preserving array order and arbitrary labels.
function canonicalContent(raw: RawAggregates, legacy?: Set<object>) {
  return JSON.stringify(raw, (_, value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value
    const strip = legacy?.has(value)
    return Object.fromEntries(Object.keys(value).sort()
      .filter(key => !strip || (key !== 'longContext' && key !== 'cacheWrite1h'))
      .map(key => [key, (value as Record<string, unknown>)[key]]))
  })
}

// A project, tool or model can itself be named "longContext" or "cacheWrite1h".
// Strip pricing detail only on token records produced by the collector.
function legacyContent(raw: RawAggregates, content: string) {
  const detailed = new Set<object>()
  function include(t: Tokens) {
    if (t.longContext !== undefined || t.cacheWrite1h !== undefined) detailed.add(t)
  }
  Object.values(raw.models).forEach(include)
  for (const models of Object.values(raw.tokensBySource)) Object.values(models).forEach(include)
  for (const project of Object.values(raw.projects)) Object.values(project.tokensByModel).forEach(include)
  for (const day of Object.values(raw.days)) {
    include(day.tokens)
    for (const pool of [day, ...Object.values(day.usageBySource ?? {})])
      Object.values(pool.unlinkedByModel ?? {}).forEach(include)
  }
  return detailed.size ? canonicalContent(raw, detailed) : content
}

const machineIds = (file: StatsInput) => file.machines ?? [file.machine]

// A missing override may be an older save. An explicit null is a known
// unlabelled stretch and cannot be replaced by a conflicting project.
function historyVersion(raw: RawAggregates, content: string) {
  const labels = new Map<string, string | null>()
  let base = raw
  for (const [id, session] of Object.entries(raw.sessions)) {
    if (session.stretchProject === undefined) continue
    if (base === raw) base = { ...raw, sessions: { ...raw.sessions } }
    labels.set(id, session.stretchProject)
    base.sessions[id] = { ...session }
    delete base.sessions[id].stretchProject
  }
  const priced = labels.size ? canonicalContent(base) : content
  const legacy = legacyContent(base, priced)
  return { content, legacy, priced, labels }
}

type Version = ReturnType<typeof historyVersion>

function includesVersion(candidate: Version, older: Version) {
  if (older.priced !== older.legacy && candidate.priced !== older.priced) return false
  for (const [id, label] of older.labels)
    if (candidate.labels.get(id) !== label) return false
  return true
}

function uniqueHistories(files: readonly StatsInput[]) {
  if (files.length === 1) return files
  const exact = new Map<string, StatsInput[]>()
  const versions = new Map<string, Version[]>()
  for (const file of files) {
    const content = canonicalContent(file.raw)
    const copies = exact.get(content)
    if (copies) {
      copies.push(file)
      continue
    }
    exact.set(content, [file])
    const version = historyVersion(file.raw, content)
    const group = versions.get(version.legacy) ?? []
    group.push(version)
    versions.set(version.legacy, group)
  }

  const histories = new Map<string, StatsInput[]>()
  for (const group of versions.values()) {
    // Only collapse into a unique richest copy. Conflicting histories stay additive.
    const richest = group.filter(v => !group.some(other => other !== v && includesVersion(other, v)))
    for (const version of group) {
      const matches = richest.filter(v => includesVersion(v, version))
      const id = matches.length === 1 ? matches[0].content : version.content
      const copies = histories.get(id) ?? []
      copies.push(...exact.get(version.content)!)
      histories.set(id, copies)
    }
  }

  // Every copy of a history may require the same machine, even when the
  // copies came from different merges. Prefer those IDs before breaking ties.
  const required = new Set<string>()
  for (const [first, ...copies] of histories.values()) {
    const common = new Set(machineIds(first))
    for (const copy of copies) {
      if (!common.size) break
      const ids = new Set(machineIds(copy))
      for (const id of common) if (!ids.has(id)) common.delete(id)
    }
    for (const id of common) required.add(id)
  }
  const extra = (file: StatsInput) => machineIds(file).filter(id => !required.has(id)).length
  const key = (file: StatsInput) => JSON.stringify([[...machineIds(file)].sort(), file.machine])
  return Array.from(histories, ([id, group]) => {
    const owner = group.reduce((a, b) => {
      const difference = extra(a) - extra(b)
      return difference < 0 || difference === 0 && key(a) <= key(b) ? a : b
    })
    return { ...owner, raw: exact.get(id)![0].raw }
  })
}

export function mergeStatsWithMachines(files: readonly StatsInput[]) {
  if (!files.length) throw new Error('Expected at least one stats file')
  // Add normalization warnings after comparing histories so synced copies still match.
  const notes = new Set<string>()
  const unique = uniqueHistories(files.map(file => normalizeCache(file, notes)))
  const machines = [...new Set(unique.flatMap(machineIds))].sort()
  const raws = unique.map(({ raw, machine }) => ({
    ...raw, warnings: raw.warnings.map(message => `[${machine}] ${message}`),
  }))
  const collisions = new Set<string>()
  const merged = raws.reduce((a, b): RawAggregates => {
    if (a.year !== b.year) throw new Error(`Cannot merge different years (${a.year} and ${b.year})`)
    return {
      // Growth assigns absolute session bounds to dates. Keep local day buckets intact.
      year: a.year, timeZone: a.timeZone === b.timeZone ? a.timeZone : 'UTC',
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
  merged.warnings.push(...notes)
  if (collisions.size || raws.some(r => r.overlap)) merged.overlap = true
  if (collisions.size)
    merged.warnings.push(`${collisions.size} sessions appear in more than one stats file; their per-day counts may be doubled`)
  if (raws.some(raw => raw.timeZone !== merged.timeZone))
    merged.warnings.push(`Stats files use different time zones. Using ${merged.timeZone}`)
  return { raw: merged, machines }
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
