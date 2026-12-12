import { validTrace } from './session.js'
import type { RawAggregates } from './types.js'

export interface StatsFile {
  kind: 'yearwoven.stats'
  schemaVersion: 1
  tool: string
  machine: string
  machines?: string[]
  generatedAt: string
  raw: RawAggregates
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
    && isRecord(raw.sessions) && Object.values(raw.sessions).every(s => isRecord(s) && typeof s.minutes === 'number' && validTrace(s))
}

export function parseStatsFile(file: unknown): StatsFile {
  if (!file || typeof file !== 'object' || !('kind' in file) || file.kind !== 'yearwoven.stats')
    throw new Error('Invalid stats file kind. Expected yearwoven.stats')
  if (!('schemaVersion' in file) || file.schemaVersion !== 1)
    throw new Error('Unsupported stats file schemaVersion. Expected 1')
  if (!('machine' in file) || typeof file.machine !== 'string'
    || ('machines' in file && (!Array.isArray(file.machines) || !file.machines.length
      || !file.machines.every(id => typeof id === 'string' && id.length)))
    || !('tool' in file) || typeof file.tool !== 'string'
    || !('generatedAt' in file) || typeof file.generatedAt !== 'string'
    || !('raw' in file) || !hasAggregates(file.raw))
    throw new Error('Incomplete yearwoven.stats file')
  const stats = file as StatsFile
  return { ...stats, machines: stats.machines ?? [stats.machine] }
}
