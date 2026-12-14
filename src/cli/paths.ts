import { realpathSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'
import { createStatsFile, machineId, writeStatsFile } from '../core/stats-file.js'
import type { RawAggregates } from '../core/types.js'

// Let the OS resolve symlinks before "..". For missing inputs and errors,
// resolve the existing parent and keep the unavailable suffix for diagnosis.
function physicalPath(path: string) {
  const suffix: string[] = []
  for (;;) {
    try {
      return join(realpathSync.native(path), ...suffix)
    } catch {
      const parent = dirname(path)
      if (parent === path) return undefined
      suffix.unshift(basename(path))
      path = parent
    }
  }
}

export function displayPath(path: string) {
  // Leave ~/ outside the quotes so the shell still expands it.
  const quote = (value: string) => /^[\w./-]+$/.test(value) ? value : "'" + value.replaceAll("'", "'\\''") + "'"
  const home = physicalPath(homedir())
  const destination = physicalPath(path)
  const cwd = physicalPath('.')
  if (!home || !destination || !cwd) return '[unavailable path]'
  const inside = (value: string) => !isAbsolute(value) && value !== '..' && !value.startsWith('..' + sep)
  const fromHome = relative(home, destination)
  // From outside home, even a relative argument can include the login name.
  if (inside(fromHome) && (isAbsolute(path) || !inside(relative(home, cwd))))
    return fromHome ? '~/' + quote(fromHome) : '~'
  const fromCwd = relative(cwd, destination) || '.'
  return quote(fromCwd.startsWith('-') ? './' + fromCwd : fromCwd)
}

export function displayError(error: unknown) {
  // Node embeds absolute paths in filesystem messages and stacks.
  if (error instanceof Error && 'path' in error && typeof error.path === 'string') {
    const code = 'code' in error ? error.code : 'File error'
    const dest = 'dest' in error && typeof error.dest === 'string' ? ' -> ' + displayPath(error.dest) : ''
    return code + ' ' + displayPath(error.path) + dest
  }
  if (process.env.YEARWOVEN_DEBUG === '1' && error instanceof Error) return error.stack ?? error.message
  return error instanceof Error ? error.message : String(error)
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
