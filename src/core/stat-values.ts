import { phraseKeys } from './phrases.js'
import type { Stats } from './types.js'

const basic: Record<string, (s: Stats) => number> = {
  prompts: s => s.prompts, sessions: s => s.sessions, activeDays: s => s.activeDays,
  'longestStreak.days': s => s.longestStreak.days, 'biggestDay.prompts': s => s.biggestDay.prompts,
  commits: s => s.commits.count, 'tokens.total': s => s.tokens.total,
}
for (const key of phraseKeys) basic[key] = s => s.phrases[key]

const transcript: typeof basic = {
  interrupts: s => s.interrupts, toolCalls: s => s.toolCalls,
  activeHours: s => s.activeHours, 'longestSession.minutes': s => s.longestSession.minutes,
}
const aliases = new Map([
  ['longestStreak', 'longestStreak.days'], ['biggestDay', 'biggestDay.prompts'],
  ['commits.count', 'commits'], ['tools', 'toolCalls'],
])
for (const key of phraseKeys) aliases.set('phrases.' + key, key)

export const canonicalStatKeys = Object.keys({ ...basic, ...transcript })
export const statKeys = [...canonicalStatKeys, ...aliases.keys()]
export const canonicalStat = (key: string) => aliases.get(key) ?? key

export const growthDays = 90

// Keep the same set of transcript sources for both windows. History, cache
// and web exports do not establish coverage for coding transcript metrics.
export function transcriptCoverage(coverage: Stats['coverage']) {
  const ranges = [coverage['claude-code'], coverage.codex].filter(c => c?.transcriptFrom)
  const since = ranges.map(c => c!.transcriptFrom!).sort().at(-1) ?? ''
  const until = ranges.map(c => c!.transcriptTo ?? c!.to).sort()[0] ?? ''
  const days = (Date.parse(until) - Date.parse(since)) / 86400000 + 1
  return { since, until, available: days >= 30, comparable: days >= 2 * growthDays }
}

export function statValues(s: Stats, coverage = s.coverage) {
  const transcripts = transcriptCoverage(coverage).available
  const values = new Map(Object.entries(transcripts ? { ...basic, ...transcript } : basic).map(([key, read]) => [key, read(s)]))
  for (const [alias, key] of aliases) {
    const value = values.get(key)
    if (value !== undefined) values.set(alias, value)
  }
  return values
}
