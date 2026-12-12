import type { Badge, Stats } from './types.js'

export const badgeNames = new Map([
  ['streak7', 'Seven Day Streak'],
  ['streak30', 'Thirty Day Streak'],
  ['centurion', 'Centurion'],
  ['fullCalendar', 'Full Calendar'],
  ['midnightOil', 'Midnight Oil'],
  ['longHaul', 'Long Haul'],
  ['modelCollector', 'Model Collector'],
  ['toolbox', 'Toolbox'],
  ['bilingual', 'Bilingual'],
  ['commitMachine', 'Commit Machine'],
  ['polite', 'Polite'],
])

export function computeBadges(s: Stats): Badge[] {
  const badges: Badge[] = []
  function award(id: string, value: number, threshold: number) {
    if (value >= threshold) badges.push({ id, name: badgeNames.get(id)!, value })
  }

  award('streak7', s.longestStreak.days, 7)
  award('streak30', s.longestStreak.days, 30)
  award('centurion', s.activeDays, 100)
  award('fullCalendar', s.months.filter(n => n > 0).length, 12)
  award('midnightOil', s.midnightDays ?? 0, 20)
  award('longHaul', s.longestSession.minutes, 240)
  award('modelCollector', new Set(s.models.filter(m => m.name !== 'unknown').map(m => m.family)).size, 4)
  award('toolbox', s.toolCalls, 1000)
  award('bilingual', [s.bySource['claude-code'], s.bySource.codex].filter(x => x.sessions > 0).length, 2)
  award('commitMachine', s.commits.count, 1000)
  if (s.prompts) award('polite', 100 * s.phrases.thanks / s.prompts, 5)
  return badges
}
