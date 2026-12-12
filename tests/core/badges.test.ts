import { expect, test } from 'vitest'
import { computeBadges } from '../../src/core/badges.js'
import { derive } from '../../src/core/derive.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'

const prompt = { source: 'codex', sessionKey: 's', kind: 'prompt', ts: Date.UTC(2026, 0, 1) } as const
const stats = (b: StatsBuilder) => derive(b.result(), { asOf: '', models: [] })

test('awards each badge at its threshold', () => {
  const s = stats(new StatsBuilder(2026, 'UTC'))
  const ids = () => computeBadges(s).map(b => b.id).sort()
  s.longestStreak.days = 7
  expect(ids()).toEqual(['streak7'])
  s.longestStreak.days = 30
  s.activeDays = 100
  s.months.fill(1)
  s.longestSession.minutes = 240
  s.models = ['a', 'b', 'c', 'd'].map(family => ({ family, name: family, tokens: s.tokens, messages: 1 }))
  s.toolCalls = s.commits.count = 1000
  s.bySource.codex.sessions = s.bySource['claude-code'].sessions = 1
  s.prompts = 100
  s.phrases.thanks = 5
  expect(ids()).toEqual(['bilingual', 'centurion', 'commitMachine', 'fullCalendar', 'longHaul',
    'modelCollector', 'polite', 'streak30', 'streak7', 'toolbox'])
  s.longestStreak.days = 6
  s.activeDays--
  s.months[0] = 0
  s.longestSession.minutes--
  s.models[3].family = 'a'
  s.toolCalls = s.commits.count = 999
  s.bySource.codex.sessions = 0
  s.prompts++
  expect(ids()).toEqual([])
})

test('midnight Oil counts distinct local prompt days before 05:00', () => {
  const b = new StatsBuilder(2026, 'Europe/Berlin')
  for (let day = 1; day <= 20; day++)
    for (let i = 0; i < 2; i++) b.add({ ...prompt, ts: Date.UTC(2026, 0, day, day === 20 ? 4 : 3, 59) })
  expect(stats(b).badges.map(x => x.id)).not.toContain('midnightOil')
  b.add({ ...prompt, ts: Date.UTC(2026, 0, 19, 23) })
  expect(stats(b).badges).toContainEqual(expect.objectContaining({ id: 'midnightOil', value: 20 }))
})
