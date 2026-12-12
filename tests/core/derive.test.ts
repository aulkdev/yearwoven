import { expect, test } from 'vitest'
import { derive } from '../../src/core/derive.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'

const prompt = { source: 'codex', sessionKey: 's', kind: 'prompt', ts: Date.UTC(2026, 0, 1) } as const
const stats = (b: StatsBuilder) => derive(b.result(), { asOf: '', models: [] })

test('longest streak spans month boundary', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const day of [30, 31, 32, 33, 35])
    b.add({ ...prompt, project: 'demo', ts: Date.UTC(2026, 0, day) })
  for (let i = 0; i < 2; i++)
    b.add({ ...prompt, project: 'demo', kind: 'commit', ts: Date.UTC(2026, 0, 34),
      sessionKey: 'git', commit: { key: 'a', added: 5, deleted: 2 } })
  const s = stats(b)
  expect(s.longestStreak).toEqual({ days: 4, from: '2026-01-30', to: '2026-02-02' })
  expect(s).toMatchObject({ activeDays: 5, sessions: 1, commits: { count: 1, added: 5, deleted: 2 } })
  expect(s.projects[0]).toMatchObject({ activeDays: 5, commits: 1, sessions: 1 })
  expect(s.daily).toHaveLength(365)
  expect(s.months.slice(0, 2)).toEqual([2, 3])
})

test('peakHours is the 3-hour window with most prompts, wrapping midnight', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const hour of [23, 0, 1]) b.add({ ...prompt, ts: Date.UTC(2026, 0, 1, hour) })
  expect(stats(b).peakHours).toEqual([23, 2])
})

test('growth compares first and last 90 covered days', () => {
  const b = new StatsBuilder(2026, 'UTC')
  b.setCoverage('codex', { from: '2026-02-01', to: '2026-11-30' })
  for (const [i, date] of ['2026-05-01', '2026-05-02', '2026-09-02'].entries()) {
    const event = { ...prompt, ts: Date.parse(date), sessionKey: date }
    b.add(event)
    for (let j = 0; j <= i; j++) b.add({ ...event, kind: 'tool', ts: event.ts + (i + 1) * 60000 })
    if (i === 2) b.add({ ...event, kind: 'interrupt' })
  }
  expect(stats(b).growth).toEqual({
    sessionMinutes: { early: 1, late: 3 }, autonomy: { early: 1, late: 3 },
    interruptsPerSession: { early: 0, late: 1 },
  })
})

test('classifies exact tool names and model prefixes', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const tool of 'Edit Write MultiEdit apply_patch Read Grep Glob Bash shell exec_command WebFetch WebSearch web_search Agent Task read constructor'.split(' '))
    b.add({ ...prompt, kind: 'tool', tool })
  for (const model of ['claude-opus-4', 'claude-sonnet', 'claude-haiku', 'claude-fable', 'gpt-5-sol', 'gpt-5-astra', 'gpt-5', 'o3', 'demo'])
    b.add({ ...prompt, kind: 'assistant', model })
  const s = stats(b)
  expect(s.toolCategories).toEqual({ edit: 4, read: 1, search: 2, shell: 3, web: 3, agent: 2, other: 2 })
  expect(new Set(s.models.map(m => m.family)).size).toBe(9)
})

test('empty leap year has a complete daily series and no badges', () => {
  const s = stats(new StatsBuilder(2024, 'UTC'))
  expect(s.daily).toEqual(Array(366).fill(0))
  expect(s.badges).toEqual([])
  expect(JSON.stringify(s)).not.toContain('null')
})

test('uses active minutes for longest session and prompt share for sources', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const min of [0, 10, 50])
    b.add({ ...prompt, ts: prompt.ts + min * 60000, project: 'single' })
  for (const min of [0, 30, 1440])
    b.add({ ...prompt, source: 'chatgpt', sessionKey: 'web', project: 'multi', ts: prompt.ts + min * 60000 })
  const s = stats(b)
  expect(s.longestSession).toEqual({ minutes: 30, prompts: 3, project: 'multi' })
  expect(s.biggestDay).toEqual({ date: '2026-01-01', prompts: 5, minutes: 40 })
  expect(s.bySource.chatgpt).toEqual({ sessions: 1, agentRuns: 0, prompts: 3, share: 0.5 })
  expect(s.projects.map(p => p.label)).toEqual(['multi', 'single'])
  expect(s.currentStreak).toBe(2)
})

test('agent runs contribute usage but no human sessions or minutes', () => {
  const b = new StatsBuilder(2026, 'UTC')
  const agent = { ...prompt, project: 'demo', sessionKey: 'agent' }
  const tokens = { input: 100, output: 0, cacheRead: 0, cacheWrite: 0 }
  b.add({ ...agent, kind: 'assistant', model: 'demo', tokens })
  for (const min of [30, 60]) b.add({ ...agent, kind: 'tool', ts: prompt.ts + min * 60000 })
  b.add({ ...prompt, project: 'demo' })
  b.add({ ...prompt, ts: prompt.ts + 10 * 60000 })
  const raw = b.result()
  // Even an older file with a recorded agent duration must not win longest session.
  raw.sessions.agent.minutes = 60
  const s = derive(raw, { asOf: '', models: [{ ...tokens, match: 'demo', source: 'test' }] })
  expect(s).toMatchObject({
    sessions: 1, agentRuns: 1, bySource: { codex: { sessions: 1, agentRuns: 1 } },
    longestSession: { minutes: 10 }, biggestDay: { minutes: 10 },
    growth: { sessionMinutes: { early: 10, late: 10 } }, projects: [{ sessions: 1 }],
    tokens: { total: 100 }, toolCalls: 2, models: [{ name: 'demo' }], cost: { usd: 0.01 },
  })
})
