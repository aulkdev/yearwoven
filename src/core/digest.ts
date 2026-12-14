import { createScrubber, type ScrubOptions } from './scrub.js'
import { derive } from './derive.js'
import { defaultPricing } from './pricing.js'
import { StatsBuilder } from './stats-builder.js'
import { canonicalStatKeys, statKeys, statValues, transcriptCoverage, transcriptStats } from './stat-values.js'
import { calendar } from './time.js'
import { sourceIds, type ActivityEvent, type Coverage, type SourceId, type Stats } from './types.js'

export const DIGEST_LIMIT = 200_000
type TranscriptRanges = Partial<Record<SourceId, [string, string]>>

export interface Digest {
  kind: 'yearwoven.digest'
  schemaVersion: 1
  year: number
  profile: 'cli'
  samples: { month: number; source: SourceId; project?: string; text: string }[]
  projects: { label: string; samples: string[] }[]
  statKeys: string[]
  available: string[]
  // Older digests only saved keys that passed the local coverage check.
  transcripts?: { ranges: TranscriptRanges; nonzero: string[] }
}

type Sample = Digest['samples'][number]
const encoder = new TextEncoder()
const bytes = (value: unknown) => encoder.encode(JSON.stringify(value)).length

function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

function compareSamples(a: Sample, b: Sample) {
  return compare(a.text, b.text) || a.month - b.month || compare(a.source, b.source)
    || compare(a.project ?? '', b.project ?? '')
}

function sampler(seed: number, options?: ScrubOptions) {
  const clean = createScrubber(options)
  // Apply joins on the exact stats label from projectLabel. Omit scrub
  // matches from both collections rather than inventing a label it cannot join.
  const privateLabel = (label: string) => clean(label) !== label
  const months = Array.from({ length: 12 }, () => ({ unique: new Map<string, Sample>(), count: 0 }))
  const projects = new Map<string, Set<string>>()
  function excerpt(raw: string) {
    const line = raw.split(/[\r\n\u2028\u2029]/, 1)[0].trim()
    if ([...line].length < 12) return ''
    const text = [...clean(line)].slice(0, 120).join('').replace(/«[^»]*$/, '').trim()
    return [...text].length >= 12 ? text : ''
  }
  function addProject(label: string, text: string) {
    if (!projects.has(label)) projects.set(label, new Set())
    projects.get(label)!.add(text)
  }
  function add(month: number, source: SourceId, raw: string, label?: string) {
    const text = excerpt(raw)
    if (!text) return
    const project = label && !privateLabel(label) ? label : undefined
    const group = months[month - 1]
    group.count++
    if (project) addProject(project, text)
    const sample = { month, source, ...(project && { project }), text }
    const previous = group.unique.get(text)
    if (!previous || compareSamples(sample, previous) < 0) group.unique.set(text, sample)
  }

  function shuffle<T>(items: T[]) {
    for (let i = items.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const j = Math.floor(seed / 2 ** 32 * (i + 1))
      const item = items[i]
      items[i] = items[j]
      items[j] = item
    }
    return items
  }

  function finish(year: number, available: string[], transcripts?: Digest['transcripts']): Digest {
    const digest: Digest = { kind: 'yearwoven.digest', schemaVersion: 1, year, profile: 'cli',
      samples: [], projects: [], statKeys: [...statKeys], available, transcripts }
    let remaining = DIGEST_LIMIT - bytes(digest) - 1 // trailing newline on disk
    // Reserve most of the file for month-weighted excerpts. Count UTF-8
    // including escaping and array separators, without serializing the whole file per pick.
    let budget = remaining * .2
    for (const [label, texts] of shuffle([...projects].sort(([a], [b]) => compare(a, b)))) {
      const project = { label, samples: shuffle([...texts].sort()).slice(0, 8) }
      while (project.samples.length && bytes(project) + 1 > budget) project.samples.pop()
      if (!project.samples.length) continue
      const size = bytes(project) + 1
      digest.projects.push(project)
      budget -= size
      remaining -= size
    }
    // Give repeated text to the earliest month unless another month needs
    // it for coverage. Only the reservation pass may use those alternatives.
    const attributed = new Set<string>()
    const groups = months.map(({ unique, count }) => {
      const pool: Sample[] = [], alternatives: Sample[] = []
      for (const sample of shuffle([...unique.values()].sort(compareSamples))) {
        if (attributed.has(sample.text)) alternatives.push(sample)
        else pool.push(sample)
        attributed.add(sample.text)
      }
      return { pool, alternatives, count, taken: 0 }
    })
    // Reserve one distinct line per month whenever possible. A repeated
    // line may be another month's only candidate, so allow reassignment.
    const reserved = new Map<string, Sample>()
    function reserve(index: number, visited: Set<number>): boolean {
      if (visited.has(index)) return false
      visited.add(index)
      const { pool, alternatives } = groups[index]
      for (const sample of pool.concat(alternatives)) {
        const owner = reserved.get(sample.text)
        if (!owner || reserve(owner.month - 1, visited)) {
          reserved.set(sample.text, sample)
          return true
        }
      }
      return false
    }
    groups.forEach((_, i) => reserve(i, new Set()))
    const seen = new Set<string>()
    function take(sample: Sample) {
      if (seen.has(sample.text)) return
      const size = bytes(sample) + 1
      if (size > remaining) return
      seen.add(sample.text)
      digest.samples.push(sample)
      groups[sample.month - 1].taken++
      remaining -= size
    }
    for (const sample of reserved.values()) take(sample)
    // Allocate the rest by prompt volume, lowest sampled fraction first.
    const minimum = bytes({ month: 1, source: 'codex', text: ' '.repeat(12) })
    while (remaining >= minimum) {
      const group = groups.filter(m => m.pool.length)
        .sort((a, b) => a.taken / a.count - b.taken / b.count)[0]
      if (!group) break
      take(group.pool.pop()!)
    }
    return digest
  }
  function project(label: string, raw: string) {
    const text = excerpt(raw)
    if (text && !privateLabel(label)) addProject(label, text)
  }
  return { add, finish, project }
}

export async function buildDigest(events: AsyncIterable<ActivityEvent>, seed: number,
  options: ScrubOptions & { year?: number; stats?: Stats; coverage?: Partial<Record<SourceId, Coverage>> } = {}): Promise<Digest> {
  const samples = sampler(seed, options)
  let year = options.year
  let builder: StatsBuilder | undefined
  for await (const event of events) {
    const date = new Date(event.ts)
    year ??= date.getFullYear()
    if (!options.stats) builder ??= new StatsBuilder(year, Intl.DateTimeFormat().resolvedOptions().timeZone)
    builder?.add(event)
    if (event.kind !== 'prompt' || date.getFullYear() !== year) continue
    if (event.text) samples.add(date.getMonth() + 1, event.source, event.text, event.project)
  }
  if (builder && options.coverage)
    for (const [source, range] of Object.entries(options.coverage)) builder.setCoverage(source as SourceId, range)
  const stats = options.stats ?? (builder && derive(builder.result(), defaultPricing))
  const values = stats && statValues(stats)
  const ranges: TranscriptRanges = {}
  for (const source of sourceIds) {
    const range = stats?.coverage[source]
    if (range?.transcriptFrom) ranges[source] = [range.transcriptFrom, range.transcriptTo ?? range.to]
  }
  const nonzero = Object.keys(transcriptStats).filter(key => stats && transcriptStats[key](stats))
  return samples.finish(year ?? new Date().getFullYear(), canonicalStatKeys.filter(key => values?.get(key)), { ranges, nonzero })
}

export function mergeDigests(files: readonly Digest[], options?: ScrubOptions): Digest {
  const year = files[0].year
  const samples = sampler(year, options)
  for (const file of files) {
    if (file.year !== year) throw new Error('Cannot merge different years')
    for (const s of file.samples) samples.add(s.month, s.source, s.text, s.project)
    for (const p of file.projects) for (const text of p.samples) samples.project(p.label, text)
  }
  const available = new Set(files.flatMap(file => file.available ?? []))
  const keys = Object.keys(transcriptStats)
  if (files.some(file => !file.transcripts)) {
    // Without dates we cannot prove that different machines share a window.
    if (files.length > 1) for (const key of keys) available.delete(key)
    return samples.finish(year, canonicalStatKeys.filter(key => available.has(key)))
  }
  // Match stats merging: extend each source first, then intersect sources.
  const dates = new Set(calendar(year))
  const coverage: Stats['coverage'] = {}
  const ranges: TranscriptRanges = {}
  for (const source of sourceIds) {
    for (const file of files) {
      const pair = file.transcripts?.ranges?.[source]
      if (!Array.isArray(pair) || !dates.has(pair[0]) || !dates.has(pair[1]) || pair[0] > pair[1]) continue
      const previous = ranges[source]
      const from = previous && previous[0] < pair[0] ? previous[0] : pair[0]
      const to = previous && previous[1] > pair[1] ? previous[1] : pair[1]
      ranges[source] = [from, to]
      coverage[source] = { from, transcriptFrom: from, to }
    }
  }
  const nonzero = keys.filter(key => files.some(f =>
    Array.isArray(f.transcripts?.nonzero) && f.transcripts.nonzero.includes(key)))
  for (const key of keys) available.delete(key)
  if (transcriptCoverage(coverage).available) for (const key of nonzero) available.add(key)
  return samples.finish(year, canonicalStatKeys.filter(key => available.has(key)), { ranges, nonzero })
}
