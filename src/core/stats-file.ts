import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { hostname } from 'node:os'
import type { RawAggregates } from './types.js'

export interface StatsFile {
  kind: 'yearwoven.stats'
  schemaVersion: 1
  tool: string
  machine: string
  generatedAt: string
  raw: RawAggregates
}

export function machineId() {
  return createHash('sha256').update(hostname()).digest('hex').slice(0, 8)
}

export function createStatsFile(raw: RawAggregates, tool: string): StatsFile {
  const machine = machineId()
  return { kind: 'yearwoven.stats', schemaVersion: 1, tool, machine, generatedAt: new Date().toISOString(), raw }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// Check the v1 containers and the fields that were optional during collection development.
function hasAggregates(raw: unknown): boolean {
  return isRecord(raw) && Number.isInteger(raw.year) && typeof raw.timeZone === 'string'
    && Array.isArray(raw.hours) && raw.hours.length === 24 && Array.isArray(raw.warnings)
    && isRecord(raw.projects) && isRecord(raw.models) && isRecord(raw.tokensBySource)
    && isRecord(raw.tools) && isRecord(raw.phrases) && isRecord(raw.coverage)
    && isRecord(raw.days) && Object.values(raw.days).every(day => isRecord(day) && typeof day.midnightPrompt === 'boolean'
      && typeof day.slots === 'string' && /^[0-9a-f]{24}$/i.test(day.slots))
    && isRecord(raw.sessions) && Object.values(raw.sessions).every(s => isRecord(s) && typeof s.minutes === 'number')
}

export async function readStatsFile(path: string): Promise<StatsFile> {
  return parseStatsFile(JSON.parse(await readFile(path, 'utf8')))
}

export function parseStatsFile(file: unknown): StatsFile {
  if (!file || typeof file !== 'object' || !('kind' in file) || file.kind !== 'yearwoven.stats')
    throw new Error('Invalid stats file kind. Expected yearwoven.stats')
  if (!('schemaVersion' in file) || file.schemaVersion !== 1)
    throw new Error('Unsupported stats file schemaVersion. Expected 1')
  if (!('machine' in file) || typeof file.machine !== 'string'
    || !('tool' in file) || typeof file.tool !== 'string'
    || !('generatedAt' in file) || typeof file.generatedAt !== 'string'
    || !('raw' in file) || !hasAggregates(file.raw))
    throw new Error('Incomplete yearwoven.stats file')
  return file as StatsFile
}

export async function writeStatsFile(path: string, f: StatsFile): Promise<void> {
  await writeFile(path, JSON.stringify(f) + '\n', { mode: 0o600 })
}
