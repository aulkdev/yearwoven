import { mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { createStatsFile, machineId, writeStatsFile } from '../core/stats-file.js'
import type { RawAggregates } from '../core/types.js'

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
