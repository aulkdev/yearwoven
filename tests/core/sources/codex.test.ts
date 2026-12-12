import { appendFile, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { makeCodexFixture } from '../../../fixtures/gen/codex.js'
import { codexCwds, codexEvents } from '../../../src/core/sources/codex.js'
import { StatsBuilder } from '../../../src/core/stats-builder.js'
import type { ActivityEvent } from '../../../src/core/types.js'

let home: string
let dir: string
beforeEach(async () => {
  const fixture = await makeCodexFixture()
  home = fixture.home
  dir = fixture.dir
})
afterEach(async () => {
  await rm(home, { recursive: true, force: true })
})

async function collect(includeText = false) {
  const builder = new StatsBuilder(2026, Intl.DateTimeFormat().resolvedOptions().timeZone)
  const events: ActivityEvent[] = []
  const progress: number[] = []
  for await (const event of codexEvents(dir, {
    year: 2026, includeText, labels: new Map(),
    onWarn: m => builder.warn(m),
    onCoverage: c => builder.setCoverage('codex', c),
    onProgress: n => progress.push(n),
  })) {
    events.push(event)
    builder.add(event)
  }
  return { events, raw: builder.result(), progress }
}

it('token_count events are cumulative per session: emit deltas, never double count', async () => {
  const { events, raw } = await collect()
  expect(events.filter(e => e.sessionKey === 'e78f85063a461541' && e.kind === 'assistant').map(e => e.tokens))
    .toEqual([
      { input: 30, cacheRead: 70, output: 5, cacheWrite: 0 },
      { input: 30, cacheRead: 10, output: 3, cacheWrite: 0 },
    ])
  expect(raw.days['2026-06-01'].tokens).toEqual({ input: 63, cacheRead: 82, output: 9, cacheWrite: 0 })
})

it('model attributed from the latest turn context', async () => {
  const { raw } = await collect()
  expect(raw.models['model-a']).toMatchObject({ messages: 1, cacheRead: 70 })
  expect(raw.models['model-b']).toMatchObject({ messages: 1, cacheRead: 10 })
  expect(raw.models['model-c']).toMatchObject({ messages: 1, cacheRead: 2 })
})

it('function calls → tool events with tool name', async () => {
  expect((await collect()).raw.tools).toEqual({ exec_command: 1, apply_patch: 1, read: 1 })
})

it('account ids never emitted', async () => {
  const { events, raw } = await collect()
  expect(events.length).toBeGreaterThan(0)
  expect(JSON.stringify({ events, raw })).not.toMatch(/private-|session-one|\/u\/|Please check|Thanks|Perfect/)
  expect(JSON.stringify((await collect(true)).events)).not.toMatch(/private-|session-one|\/u\//)
})

it('2025 file with 2026 events counts only the 2026 events', async () => {
  const { raw } = await collect()
  expect(Object.keys(raw.days).sort()).toEqual(['2026-01-01', '2026-06-01'])
  expect(raw.days['2026-01-01']).toMatchObject({
    prompts: 1, tokens: { input: 5, cacheRead: 5, output: 2, cacheWrite: 0 },
  })
  expect(raw.models['model-d'].input).toBe(5)
  expect(raw.coverage.codex).toEqual({ from: '2026-01-01', to: '2026-06-01', transcriptFrom: '2026-01-01' })
  expect((await codexCwds(dir)).sort()).toEqual(['/u/a/web', '/u/b/archive'])
})

it('counts only human prompts across both formats, excluding context, agents, review and compaction', async () => {
  const { events, raw } = await collect(true)
  expect(events.filter(e => e.kind === 'prompt').map(e => e.text).sort()).toEqual(['Perfect', 'Please check this', 'Thanks'])
  expect(events.filter(e => e.kind !== 'prompt').every(e => !('text' in e) && !('phraseHits' in e))).toBe(true)
  expect(raw.phrases).toMatchObject({ please: 1, thanks: 1, perfect: 1 })
  expect(raw.projects.web.prompts).toBe(2)
  expect(raw.days['2026-06-01'].interrupts).toBe(1)
  expect(raw.warnings).toEqual(['Invalid Codex transcript line 8'])
})

it('reports every 250 files inside the window and tolerates a missing source', async () => {
  const day = join(dir, 'sessions/2026/06/01')
  for (let i = 0; i < 497; i++) await writeFile(join(day, i + '.jsonl'), '')
  expect((await collect()).progress).toEqual([250, 500])
  await rm(dir, { recursive: true })
  expect(await codexCwds(dir)).toEqual([])
  expect((await collect()).raw.coverage).toEqual({})
})

it('streams a 200k-line file under 150 MB RSS', async () => {
  const day = join(home, 'sessions/2026/01/01')
  await mkdir(day, { recursive: true })
  const file = join(day, 'rollout-large.jsonl')
  await writeFile(file, JSON.stringify({ type: 'session_meta', payload: { id: 'large' } }) + '\n')
  const line = JSON.stringify({
    timestamp: new Date(2026, 0, 1, 12).toISOString(), type: 'response_item',
    payload: { type: 'function_call', name: 'read', arguments: 'x'.repeat(700) },
  }) + '\n'
  await appendFile(file, line.repeat(999))
  const chunk = line.repeat(1000)
  for (let i = 1; i < 200; i++) await appendFile(file, chunk)
  let calls = 0
  const start = process.memoryUsage().rss
  let peak = start
  for await (const event of codexEvents(home, {
    year: 2026, labels: new Map(), onWarn: () => {}, onCoverage: () => {},
  })) {
    if (event.kind === 'tool') calls++
    if (calls % 1000 === 0) peak = Math.max(peak, process.memoryUsage().rss)
  }
  expect(calls).toBe(199_999)
  expect(peak - start).toBeLessThan(150_000_000)
}, 10_000)
