import { mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { createStatsFile, writeStatsFile } from '../core/stats-file.js'
import type { RawAggregates } from '../core/types.js'

export function outputDir(year: number) {
  return join(homedir(), 'yearwoven', String(year))
}

export async function saveStats(raw: RawAggregates, out: string | undefined, command: 'collect' | 'merge') {
  const file = createStatsFile(raw, 'yearwoven')
  const name = command === 'collect' ? `stats.${file.machine}.json` : 'stats.json'
  const path = out ?? join(outputDir(raw.year), name)
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  await writeStatsFile(path, file)
  return path
}
