import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { hostname } from 'node:os'
import type { RawAggregates } from './types.js'
import { parseStatsFile, type StatsFile } from './parse-stats.js'

export { parseStatsFile, type StatsFile }

export function machineId() {
  return createHash('sha256').update(hostname()).digest('hex').slice(0, 8)
}

export function createStatsFile(raw: RawAggregates, tool: string): StatsFile {
  const machine = machineId()
  return { kind: 'yearwoven.stats', schemaVersion: 1, tool, machine, generatedAt: new Date().toISOString(), raw }
}

export async function readStatsFile(path: string): Promise<StatsFile> {
  return parseStatsFile(JSON.parse(await readFile(path, 'utf8')))
}

export async function writeStatsFile(path: string, f: StatsFile): Promise<void> {
  await writeFile(path, JSON.stringify(f) + '\n', { mode: 0o600 })
}
