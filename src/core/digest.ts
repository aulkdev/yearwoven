import { createScrubber, type ScrubOptions } from './scrub.js'
import { statKeys } from './stat-values.js'
import type { ActivityEvent, SourceId } from './types.js'

export const DIGEST_LIMIT = { cli: 200_000, web: 30_000 }
export interface Digest {
  kind: 'yearwoven.digest'
  schemaVersion: 1
  year: number
  profile: 'cli' | 'web'
  samples: { month: number; source: SourceId; project?: string; text: string }[]
  projects: { label: string; samples: string[] }[]
  statKeys: string[]
}

type Sample = Digest['samples'][number]
const encoder = new TextEncoder()
const bytes = (value: unknown) => encoder.encode(JSON.stringify(value)).length

function sampler(seed: number, options?: ScrubOptions) {
  const clean = createScrubber(options)
  const months = Array.from({ length: 12 }, () => ({ unique: new Map<string, Sample>(), count: 0 }))
  const projects = new Map<string, Set<string>>()
  function excerpt(raw: string) {
    const line = raw.split(/[\r\n\u2028\u2029]/, 1)[0].trim()
    if (line.length < 12) return ''
    const text = clean(line).slice(0, 120).replace(/[\uD800-\uDBFF]$/, '').replace(/«[^»]*$/, '').trim()
    return [...text].length >= 12 ? text : ''
  }
  function addProject(label: string, text: string) {
    if (!projects.has(label)) projects.set(label, new Set())
    projects.get(label)!.add(text)
  }
  function add(month: number, source: SourceId, raw: string, label?: string) {
    const text = excerpt(raw)
    if (!text) return
    const project = label && clean(label)
    const group = months[month - 1]
    group.count++
    if (project) addProject(project, text)
    if (!group.unique.has(text))
      group.unique.set(text, { month, source, ...(project && { project }), text })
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

  function finish(year: number, profile: Digest['profile']): Digest {
    const digest: Digest = { kind: 'yearwoven.digest', schemaVersion: 1, year, profile,
      samples: [], projects: [], statKeys: [...statKeys] }
    let remaining = DIGEST_LIMIT[profile] - bytes(digest) - 1 // trailing newline on disk
    // Reserve most of the file for month-weighted excerpts. Count UTF-8
    // including escaping and array separators, without serializing the whole file per pick.
    let budget = remaining * .2
    for (const [label, texts] of shuffle([...projects])) {
      const project = { label, samples: shuffle([...texts]).slice(0, 8) }
      while (project.samples.length && bytes(project) + 1 > budget) project.samples.pop()
      if (!project.samples.length) continue
      const size = bytes(project) + 1
      digest.projects.push(project)
      budget -= size
      remaining -= size
    }
    const groups = months.map(({ unique, count }) => ({ pool: shuffle([...unique.values()]), count, taken: 0 }))
    // Reserve one distinct line per month whenever possible. A repeated
    // line may be another month's only candidate, so allow reassignment.
    const reserved = new Map<string, Sample>()
    function reserve(index: number, visited: Set<number>): boolean {
      if (visited.has(index)) return false
      visited.add(index)
      for (const sample of groups[index].pool) {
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
    if (text) addProject(clean(label), text)
  }
  return { add, finish, project }
}

export async function buildDigest(events: AsyncIterable<ActivityEvent>, profile: Digest['profile'], seed: number,
  options: ScrubOptions & { year?: number } = {}): Promise<Digest> {
  const samples = sampler(seed, options)
  let year = options.year
  for await (const event of events) {
    const date = new Date(event.ts)
    year ??= date.getFullYear()
    if (event.kind === 'prompt' && event.text && date.getFullYear() === year)
      samples.add(date.getMonth() + 1, event.source, event.text, event.project)
  }
  return samples.finish(year ?? new Date().getFullYear(), profile)
}

export function mergeDigests(files: readonly Digest[]): Digest {
  const year = files[0].year
  const samples = sampler(year)
  for (const file of files) {
    if (file.year !== year) throw new Error('Cannot merge different years')
    for (const s of file.samples) samples.add(s.month, s.source, s.text, s.project)
    for (const p of file.projects) for (const text of p.samples) samples.project(p.label, text)
  }
  return samples.finish(year, files.some(f => f.profile === 'web') ? 'web' : 'cli')
}
