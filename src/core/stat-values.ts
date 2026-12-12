import { phraseKeys } from './phrases.js'
import type { Stats } from './types.js'

const basic: Record<string, (s: Stats) => number> = {
  prompts: s => s.prompts, sessions: s => s.sessions, activeDays: s => s.activeDays,
  'longestStreak.days': s => s.longestStreak.days, longestStreak: s => s.longestStreak.days,
  'biggestDay.prompts': s => s.biggestDay.prompts, biggestDay: s => s.biggestDay.prompts,
  commits: s => s.commits.count, 'commits.count': s => s.commits.count, 'tokens.total': s => s.tokens.total,
}
for (const key of phraseKeys) basic[key] = basic['phrases.' + key] = s => s.phrases[key]

const transcript: typeof basic = {
  interrupts: s => s.interrupts, tools: s => s.toolCalls, toolCalls: s => s.toolCalls,
  activeHours: s => s.activeHours, 'longestSession.minutes': s => s.longestSession.minutes,
}
const all = { ...basic, ...transcript }
export const statKeys = Object.keys(all)

export function statValues(s: Stats, transcripts: boolean) {
  return new Map<string, number>(Object.entries(transcripts ? all : basic).map(([key, read]) => [key, read(s)]))
}
