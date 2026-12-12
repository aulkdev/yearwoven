import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { countSessions } from '../core/derive.js'
import { claudeCodeCwds, claudeCodeEvents, type SourceOpts } from '../core/sources/claude-code.js'
import { codexCwds, codexEvents } from '../core/sources/codex.js'
import { gitEvents, resolveProjectRoots } from '../core/sources/git.js'
import type { SourceId } from '../core/types.js'
import { StatsBuilder } from '../core/stats-builder.js'
import { importEvents } from './imports.js'
import type { Args } from './args.js'
import { saveStats } from './paths.js'

async function needsCleanupTip(dir: string, builder: StatsBuilder) {
  try {
    const settings: unknown = JSON.parse(await readFile(join(dir, 'settings.json'), 'utf8'))
    return !(settings && typeof settings === 'object' && 'cleanupPeriodDays' in settings
      && typeof settings.cleanupPeriodDays === 'number' && settings.cleanupPeriodDays > 365)
  } catch (error) {
    // A missing settings file means Claude Code uses its default retention.
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') builder.warn('Could not read Claude Code settings')
    return true
  }
}

export async function collect(args: Extract<Args, { command: 'collect' }>) {
  const { year } = args
  const claudeDir = args.claudeDir ?? join(homedir(), '.claude')
  const codexDir = args.codexDir ?? join(homedir(), '.codex')
  const builder = new StatsBuilder(year, Intl.DateTimeFormat().resolvedOptions().timeZone)
  const labels = new Map<string, string>()
  const roots = args.noGit ? undefined : await resolveProjectRoots([
    ...await claudeCodeCwds(claudeDir), ...await codexCwds(codexDir, year),
  ], labels)
  const options = (source: SourceId): SourceOpts => ({
    year, labels,
    onWarn: message => builder.warn(message),
    onCoverage: coverage => builder.setCoverage(source, coverage),
    onProgress: files => console.error(`${source}: ${files} files`),
  })
  for await (const event of claudeCodeEvents(claudeDir, options('claude-code'))) builder.add(event)
  for await (const event of codexEvents(codexDir, options('codex'))) builder.add(event)
  for await (const event of importEvents(args.imports, options)) builder.add(event)
  if (roots) {
    for await (const event of gitEvents(roots, args.gitEmails, options('claude-code'))) builder.add(event)
  }
  const raw = builder.result()
  const tip = raw.coverage['claude-code'] && await needsCleanupTip(claudeDir, builder)
  const path = await saveStats(raw, args.out, 'collect')
  const sources = Object.entries(raw.coverage)
  console.error('Sources: ' + sources.length)
  for (const [source, dates] of sources) {
    const transcript = dates.transcriptFrom ? ` (transcripts from ${dates.transcriptFrom})` : ''
    console.error(`${source}: ${dates.from} to ${dates.to}${transcript}`)
  }
  const { sessions, agentRuns } = countSessions(raw)
  console.error('Sessions: ' + sessions)
  console.error('Agent runs: ' + agentRuns)
  console.error('Commits: ' + Object.values(raw.projects).reduce((sum, p) => sum + p.commitKeys.length, 0))
  console.error('Warnings: ' + raw.warnings.length)
  if (tip) console.error('Tip: Raise cleanupPeriodDays above 365 in Claude Code settings to keep a full year of transcripts.')
  return path
}
