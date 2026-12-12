import type { Badge, Stats } from './types.js'

export function computeBadges(s: Stats): Badge[] {
  const badges: Badge[] = []
  function award(id: string, name: string, value: number, threshold: number) {
    if (value >= threshold) badges.push({ id, name, value })
  }

  award('streak7', 'Seven Day Streak', s.longestStreak.days, 7)
  award('streak30', 'Thirty Day Streak', s.longestStreak.days, 30)
  award('centurion', 'Centurion', s.activeDays, 100)
  award('fullCalendar', 'Full Calendar', s.months.filter(n => n > 0).length, 12)
  award('midnightOil', 'Midnight Oil', s.midnightDays ?? 0, 20)
  award('longHaul', 'Long Haul', s.longestSession.minutes, 240)
  award('modelCollector', 'Model Collector', new Set(s.models.filter(m => m.name !== 'unknown').map(m => m.family)).size, 4)
  award('toolbox', 'Toolbox', s.toolCalls, 1000)
  award('bilingual', 'Bilingual', [s.bySource['claude-code'], s.bySource.codex].filter(x => x.sessions > 0).length, 2)
  award('commitMachine', 'Commit Machine', s.commits.count, 1000)
  if (s.prompts) award('polite', 'Polite', 100 * s.phrases.thanks / s.prompts, 5)
  return badges
}
