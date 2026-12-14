import { readFile } from 'node:fs/promises'
import type { Digest } from '../core/digest.js'
import { discoverRoots, identities, saveDigest } from './digest.js'
import { countSessions } from '../core/derive.js'
import { merge as combine, mergeStatsWithMachines, overlapNote } from '../core/merge.js'
import { parseStatsFile } from '../core/stats-file.js'
import { sourceIds } from '../core/types.js'
import type { Args } from './args.js'
import { displayPath, saveStats } from './paths.js'

async function readInput(path: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    // JSON.parse diagnostics can quote private file contents.
    if (error instanceof SyntaxError) throw new Error(`Invalid JSON in ${displayPath(path)}`, { cause: error })
    throw error
  }
}

export async function readStatsInput(path: string, collectYear?: number) {
  try {
    return parseStatsFile(await readInput(path))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      const advice = collectYear === undefined
        ? 'Check the --stats path or run yearwoven collect --out with the requested filename.'
        : `Please run yearwoven collect --year ${collectYear} first.`
      throw new Error(`Missing stats file ${displayPath(path)}. ${advice}`, { cause: error })
    }
    throw error
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object'
}

function isDigest(f: unknown): f is Digest {
  return record(f) && f.kind === 'yearwoven.digest' && f.schemaVersion === 1 && Number.isInteger(f.year)
    && f.profile === 'cli'
    && Array.isArray(f.statKeys) && f.statKeys.every(k => typeof k === 'string')
    && (f.available === undefined || (Array.isArray(f.available) && f.available.every(k => typeof k === 'string')))
    && Array.isArray(f.samples) && f.samples.every((s: unknown) => record(s)
      && typeof s.month === 'number' && Number.isInteger(s.month) && s.month >= 1 && s.month <= 12
      && typeof s.source === 'string' && sourceIds.some(id => id === s.source)
      && typeof s.text === 'string' && (s.project === undefined || typeof s.project === 'string'))
    && Array.isArray(f.projects) && f.projects.every((p: unknown) => record(p)
      && typeof p.label === 'string' && Array.isArray(p.samples) && p.samples.every(t => typeof t === 'string'))
}

async function readMergeInput(path: string) {
  const file = await readInput(path)
  if (!record(file) || file.kind !== 'yearwoven.digest') return parseStatsFile(file)
  if (!isDigest(file)) throw new Error('Invalid digest file ' + displayPath(path))
  return file
}

export async function merge(args: Extract<Args, { command: 'merge' }>) {
  const files = await Promise.all(args.files.map(readMergeInput))
  const roots = files.every(f => f.kind === 'yearwoven.digest') ? await discoverRoots(files[0].year) : undefined
  const options = roots && { redact: await identities(roots.gitDirs) }
  const { raw, machines } = files.every(f => f.kind === 'yearwoven.stats')
    ? mergeStatsWithMachines(files) : { raw: combine(files, options) }
  if (args.year && args.year !== raw.year) throw new Error('Input year does not match --year')
  if ('kind' in raw) return saveDigest(raw, args.out)
  await saveStats(raw, args.out, 'merge', machines)
  if (raw.overlap) console.error(overlapNote)
  const { sessions, agentRuns } = countSessions(raw)
  console.error(`Files merged: ${files.length}\nSessions: ${sessions}\nAgent runs: ${agentRuns}\nWarnings: ${raw.warnings.length}`)
}
