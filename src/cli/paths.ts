import { mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'
import { createStatsFile, machineId, writeStatsFile } from '../core/stats-file.js'
import type { RawAggregates } from '../core/types.js'

export function displayPath(path: string) {
  // Leave ~/ outside the quotes so the shell still expands it.
  const quote = (value: string) => /^[\w./-]+$/.test(value) ? value : "'" + value.replaceAll("'", "'\\''") + "'"
  if (!isAbsolute(path)) return quote(path)
  const fromHome = relative(homedir(), path)
  if (!fromHome) return '~'
  if (!isAbsolute(fromHome) && fromHome !== '..' && !fromHome.startsWith('..' + sep))
    return '~/' + quote(fromHome)
  const fromCwd = relative(process.cwd(), path) || '.'
  return quote(fromCwd.startsWith('-') ? './' + fromCwd : fromCwd)
}

export function outputDir(year: number) {
  return join(homedir(), 'yearwoven', String(year))
}

export function collectPath(year: number, machine = machineId()) {
  return join(outputDir(year), `stats.${machine}.json`)
}

export async function saveStats(raw: RawAggregates, out: string | undefined, command: 'collect' | 'merge', machines?: string[]) {
  const file = createStatsFile(raw, 'yearwoven', machines)
  const path = out ?? (command === 'collect' ? collectPath(raw.year, file.machine) : join(outputDir(raw.year), 'stats.json'))
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  await writeStatsFile(path, file)
  return path
}
