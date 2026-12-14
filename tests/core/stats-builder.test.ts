import { expect, test } from 'vitest'
import { StatsBuilder } from '../../src/core/stats-builder.js'

const prompt = { source: 'codex', sessionKey: 's', kind: 'prompt', ts: Date.UTC(2026, 0, 1) } as const

test('buckets by local date in the given time zone', () => {
  const b = new StatsBuilder(2026, 'Europe/Berlin')
  for (const date of ['2026-12-31T23:30Z', '2026-12-31T22:30Z', '2025-12-31T23:30Z'])
    b.add({ ...prompt, ts: Date.parse(date) })
  const raw = b.result()
  expect(Object.keys(raw.days).sort()).toEqual(['2026-01-01', '2026-12-31'])
  expect([raw.hours[0], raw.hours[23], raw.sessions.s.prompts]).toEqual([1, 1, 2])
})

test('buckets both occurrences of 1:30 on a 25-hour day between local midnights', () => {
  const b = new StatsBuilder(2026, 'America/New_York')
  for (const date of [
    '2026-11-01T03:59Z', '2026-11-01T04:00Z',
    '2026-11-01T05:30Z', '2026-11-01T06:30Z',
    '2026-11-02T04:59Z', '2026-11-02T05:00Z',
  ]) b.add({ ...prompt, ts: Date.parse(date) })
  const raw = b.result()
  expect(raw.days).toMatchObject({
    '2026-10-31': { prompts: 1 },
    '2026-11-01': { prompts: 4 },
    '2026-11-02': { prompts: 1 },
  })
  expect(raw.hours[1]).toBe(2)
})

test('counts assistant usage once per messageKey', () => {
  const b = new StatsBuilder(2026, 'UTC')
  const tokens = { input: 1, output: 100, cacheWrite: 2, cacheRead: 3 }
  for (let i = 0; i < 2; i++)
    b.add({ ...prompt, kind: 'assistant', project: '__proto__', model: 'm', messageKey: 'k', tokens })
  const raw = b.result()
  expect(raw.models.m).toEqual({ ...tokens, messages: 1 })
  expect(raw.days['2026-01-01'].tokens).toEqual(tokens)
  expect(raw.projects.__proto__.tokensByModel.m).toEqual(tokens)
})

test('session minutes ignore gaps over 30 minutes in timestamp order', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const min of [10, 50, 0]) b.add({ ...prompt, ts: prompt.ts + min * 60000 })
  expect(b.result().days['2026-01-01'].minutes).toBe(10)
  b.add({ ...prompt, ts: prompt.ts + 80 * 60000 })
  expect(b.result().days['2026-01-01'].minutes).toBe(40)
})

test('keeps coverage, warnings and phrase counts without raw text', () => {
  const b = new StatsBuilder(2026, 'UTC')
  const coverage = { from: '2026-01-01', to: '2026-03-01', transcriptFrom: '2026-02-01' }
  b.setCoverage('codex', coverage)
  b.warn('missing date')
  b.add({ ...prompt, phraseHits: { thanks: 2 }, text: 'private sample' })
  const raw = b.result()
  expect(raw).toMatchObject({ coverage: { codex: coverage }, warnings: ['missing date'], phrases: { thanks: 2 } })
  expect(JSON.stringify(raw)).not.toContain('private sample')
})

test('only sessions with prompts accrue active minutes, including events before the first prompt', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const min of [0, 30, 60]) b.add({ ...prompt, kind: 'tool', ts: prompt.ts + min * 60000 })
  expect(b.result().days['2026-01-01'].minutes).toBe(0)
  expect(b.result().sessions.s.minutes).toBe(0)
  b.add({ ...prompt, ts: prompt.ts + 60 * 60000 })
  expect(b.result().days['2026-01-01'].minutes).toBe(60)
})

test('counts keyed prompts once per source and keeps all unkeyed prompts', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (let i = 0; i < 2; i++) {
    b.add({ ...prompt, messageKey: 'key' })
    b.add(prompt)
  }
  b.add({ ...prompt, source: 'claude-code', sessionKey: 'other', messageKey: 'key' })
  const raw = b.result()
  expect(raw.sessions.s.prompts).toBe(3)
  expect(raw.days['2026-01-01'].prompts).toBe(4)
  expect(raw.hours[0]).toBe(4)
})
