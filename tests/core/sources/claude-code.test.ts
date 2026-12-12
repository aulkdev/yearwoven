import { appendFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { makeClaudeCodeFixture } from '../../../fixtures/gen/claude-code.js'
import { projectLabel } from '../../../src/core/project-label.js'
import { claudeCodeCwds, claudeCodeEvents } from '../../../src/core/sources/claude-code.js'
import { readJsonl } from '../../../src/core/sources/jsonl.js'
import { StatsBuilder } from '../../../src/core/stats-builder.js'
import type { ActivityEvent } from '../../../src/core/types.js'

let home: string
let dir: string
beforeEach(async () => {
  const fixture = await makeClaudeCodeFixture(new Date(2026, 11, 12))
  home = fixture.home
  dir = fixture.dir
})
afterEach(async () => {
  await rm(home, { recursive: true, force: true })
})

async function collect(includeText = false) {
  const builder = new StatsBuilder(2026, Intl.DateTimeFormat().resolvedOptions().timeZone)
  const events: ActivityEvent[] = []
  for await (const event of claudeCodeEvents(dir, {
    year: 2026, includeText, labels: new Map(),
    onWarn: m => builder.warn(m),
    onCoverage: c => builder.setCoverage('claude-code', c),
  })) {
    events.push(event)
    builder.add(event)
  }
  return { events, raw: builder.result() }
}

it('transcripts: prompts exclude tool_result lines; interrupts detected; tokens deduped by message.id', async () => {
  const { events, raw } = await collect()
  const session = events.filter(e => e.sessionKey === '5a2a78eb52fc21ba')
  expect(session.map(e => e.kind)).toEqual(['prompt', 'assistant', 'tool', 'tool', 'interrupt'])
  expect(session[1]).toMatchObject({
    messageKey: 'msg-1', model: 'model-a', tokens: { input: 10, output: 2, cacheWrite: 3, cacheRead: 5 },
  })
  expect(session.slice(2, 4).map(e => e.tool)).toEqual(['Read', 'Edit'])
  expect(raw.phrases).toMatchObject({ thanks: 1, please: 1, perfect: 1 })
  expect(raw.days['2026-12-10'].prompts).toBe(1)
})

it('history fills prompts only for sessions with no transcript', async () => {
  const { events } = await collect(true)
  const prompts = events.filter(e => e.kind === 'prompt')
  expect(prompts.map(e => e.text).sort()).toEqual(['Perfect work', 'Please check this', 'Thanks'])
  expect(prompts.find(e => e.text === 'Perfect work')?.project).toBe('archive')
  expect(prompts.map(e => e.project).sort()).toEqual(['archive', 'web', 'web·2'])
})

it('stats-cache fills tokens/tools for dates with no transcript and no history double count', async () => {
  const { raw, events } = await collect()
  expect(events.filter(e => e.sessionKey.startsWith('cache:')).map(e => e.sessionKey))
    .toEqual(Array(3).fill('cache:2026-03-04'))
  expect(raw.days['2026-03-04']).toMatchObject({
    prompts: 0, tools: 2, tokens: { input: 20, output: 10, cacheWrite: 30, cacheRead: 40 },
  })
  expect(raw.tools).toEqual({ Read: 1, Edit: 1, other: 2 })
  expect(raw.hours.reduce((a, b) => a + b)).toBe(3)
})

it('never emits account/org/credential values', async () => {
  const { events, raw } = await collect()
  expect(events.length).toBeGreaterThan(0)
  expect(JSON.stringify({ events, raw })).not.toMatch(/private-|session-one|session-old|\/u\/|Please check|Perfect work|Thanks/)
  expect(JSON.stringify((await collect(true)).events)).not.toMatch(/private-|\/u\//)
})

it('corrupt line → one warning, rest parsed', async () => {
  const { raw } = await collect()
  expect(raw.warnings).toHaveLength(1)
  expect(raw.warnings[0]).toContain('11')
  expect(raw.warnings[0]).not.toContain(home)
  expect(raw.days['2026-11-30'].interrupts).toBe(1)
})

it('coverage.transcriptFrom = earliest transcript date', async () => {
  expect((await collect()).raw.coverage['claude-code']).toEqual({
    from: '2026-02-03', to: '2026-12-10', transcriptFrom: '2026-11-30',
  })
})

it('projectLabel', () => {
  const seen = new Map<string, string>()
  expect(projectLabel('/u/a/web', '/u', seen)).toBe('web')
  expect(projectLabel('/u/b/web', '/u', seen)).toBe('web·2')
  expect(projectLabel('/u/a/web', '/u', seen)).toBe('web')
  expect(projectLabel('/u', '/u', seen)).toBe('home')
  expect(projectLabel('C:\\work\\demo', '/u', seen)).toBe('demo')
})

it('returns unique transcript and history directories for git', async () => {
  expect((await claudeCodeCwds(dir)).sort()).toEqual(['/u/a/web', '/u/b/web', '/u/c/archive'])
})

it('streams JSONL with physical line numbers and recovers after errors', async () => {
  const path = join(home, 'sample.jsonl')
  await writeFile(path, '1\r\n{bad\r\nfalse')
  const bad: number[] = []
  const rows: unknown[] = []
  for await (const row of readJsonl(path, n => bad.push(n))) rows.push(row)
  expect(rows).toEqual([1, false])
  expect(bad).toEqual([2])
})

it('handles absent optional files and corrupt cache without leaking the path', async () => {
  await rm(join(dir, 'projects'), { recursive: true })
  await rm(join(dir, 'history.jsonl'))
  await writeFile(join(dir, 'stats-cache.json'), '{private-data')
  const { events, raw } = await collect()
  expect(events).toEqual([])
  expect(raw.coverage).toEqual({})
  expect(raw.warnings).toHaveLength(1)
  expect(raw.warnings[0]).not.toContain(home)
  expect(await claudeCodeCwds(dir)).toEqual([])
})

it('keeps history for a different session on a transcript date', async () => {
  await appendFile(join(dir, 'history.jsonl'), JSON.stringify({
    display: 'Please continue', timestamp: new Date(2026, 10, 30, 12).getTime(),
    project: home, sessionId: 'independent',
  }))
  const { raw } = await collect()
  expect(raw.days['2026-11-30'].prompts).toBe(2)
  expect(raw.projects.home.prompts).toBe(1)
})

it('preserves per-model daily totals and ignores invalid and out-of-year cache dates', async () => {
  await rm(join(dir, 'projects'), { recursive: true })
  await rm(join(dir, 'history.jsonl'))
  await writeFile(join(dir, 'stats-cache.json'), JSON.stringify({
    dailyModelTokens: [
      { date: '2026-02-30', tokensByModel: { a: 10 } },
      { date: '2025-12-31', tokensByModel: { a: 10 } },
      { date: '2026-01-01', tokensByModel: { a: 7, b: 3 } },
    ],
    modelUsage: { a: { inputTokens: 1, outputTokens: 1, cacheReadInputTokens: 1 } },
  }))
  const { raw, events } = await collect()
  expect(events).toHaveLength(2)
  expect(raw.models.a).toMatchObject({ input: 2, output: 3, cacheWrite: 0, cacheRead: 2 })
  expect(raw.models.b).toMatchObject({ input: 3, output: 0, cacheWrite: 0, cacheRead: 0 })
  expect(raw.coverage['claude-code']).toEqual({ from: '2026-01-01', to: '2026-01-01' })
})

it('uses session-only dates for coverage without fabricating prompts or hours', async () => {
  await writeFile(join(dir, 'stats-cache.json'), JSON.stringify({
    dailyActivity: [{ date: '2026-01-02', sessionCount: 3, messageCount: 42, toolCallCount: 0 }],
  }))
  const { raw, events } = await collect()
  expect(raw.coverage['claude-code']?.from).toBe('2026-01-02')
  expect(events.some(e => e.sessionKey.startsWith('cache:'))).toBe(false)
  expect(raw.hours.reduce((a, b) => a + b)).toBe(3)
})
