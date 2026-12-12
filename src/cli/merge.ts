import { mergeStatsFiles } from '../core/merge.js'
import { readStatsFile } from '../core/stats-file.js'
import type { Args } from './args.js'
import { saveStats } from './paths.js'

async function readInput(path: string) {
  try {
    return await readStatsFile(path)
  } catch (error) {
    // JSON.parse diagnostics can quote private file contents.
    if (error instanceof SyntaxError) throw new Error(`Invalid JSON in ${path}`, { cause: error })
    throw error
  }
}

export async function merge(args: Extract<Args, { command: 'merge' }>) {
  const files = await Promise.all(args.files.map(readInput))
  const raw = mergeStatsFiles(files)
  await saveStats(raw, args.out, 'merge')
  console.error(`Files merged: ${files.length}\nSessions: ${Object.keys(raw.sessions).length}\nWarnings: ${raw.warnings.length}`)
}
