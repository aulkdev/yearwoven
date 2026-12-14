import { appendFile, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { makeCodexFixture } from '../../../fixtures/gen/codex.js'
import { mergeRaw } from '../../../src/core/merge.js'
import { codexCwds, codexEvents } from '../../../src/core/sources/codex.js'
import { StatsBuilder } from '../../../src/core/stats-builder.js'
import type { ActivityEvent } from '../../../src/core/types.js'

let home: string
let dir: string
let addTurns: Awaited<ReturnType<typeof makeCodexFixture>>['addTurns']
beforeEach(async () => {
  const fixture = await makeCodexFixture()
  home = fixture.home
  dir = fixture.dir
  addTurns = fixture.addTurns
})
afterEach(async () => {
  await rm(home, { recursive: true, force: true })
})

async function collect(includeText = false, sourceDir = dir) {
  const builder = new StatsBuilder(2026, Intl.DateTimeFormat().resolvedOptions().timeZone)
  const events: ActivityEvent[] = []
  const progress: number[] = []
  for await (const event of codexEvents(sourceDir, {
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

it('preserves raw Unicode line and paragraph separators without warnings', async () => {
  const text = 'first\u2028second\u2029third'
  const fixture = await makeCodexFixture(false)
  try {
    const { events, raw } = await collect(true, fixture.dir)
    expect(events.filter(e => e.text === text)).toHaveLength(1)
    expect(raw.warnings).toEqual([])
  } finally {
    await rm(fixture.home, { recursive: true, force: true })
  }
})

it('token_count events are cumulative per session: emit deltas, never double count', async () => {
  const { events, raw } = await collect()
  expect(events.filter(e => e.sessionKey === 'e78f85063a461541' && e.kind === 'assistant').map(e => e.tokens))
    .toEqual([
      { input: 30, cacheRead: 70, output: 5, cacheWrite: 0 },
      // After a reset from (100, 70, 5) to (90, 50, 3), count the rise to (96, 53, 4).
      { input: 3, cacheRead: 3, output: 1, cacheWrite: 0 },
    ])
  expect(raw.days['2026-06-01'].tokens).toEqual({ input: 36, cacheRead: 75, output: 7, cacheWrite: 0 })
})

it('model attributed from the latest turn context', async () => {
  const { raw } = await collect()
  expect(raw.models['model-a']).toMatchObject({ messages: 1, cacheRead: 70 })
  expect(raw.models['model-b']).toMatchObject({ messages: 1, cacheRead: 3 })
  expect(raw.models['model-c']).toMatchObject({ messages: 1, cacheRead: 2 })
})

it('function calls → tool events with tool name', async () => {
  const { events, raw } = await collect()
  expect(events.filter(e => e.sessionKey === 'e78f85063a461541' && e.kind === 'tool').map(e => e.tool))
    .toEqual(['exec_command', 'apply_patch', 'web_search', 'tool_search'])
  expect(raw.tools).toEqual({
    exec_command: 1, apply_patch: 1, read: 1, web_search: 1, tool_search: 1,
  })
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
  expect((await codexCwds(dir, 2026)).sort()).toEqual(['/u/a/web', '/u/b/archive'])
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

it.each([
  ['Claude Code', 'vscode', 'user'],
  ['claude code', 'vscode', 'user'],
  ['codex_exec', 'exec', 'exec'],
  ['codex_exec', 'cli', 'user'],
  ['codex-tui', 'exec', 'user'],
  ['unknown', 'cli', 'user'],
  ['codex-tui', 'cli', 'guardian_review'],
  ['codex-tui', 'cli', 'exec'],
])('keeps only tools and usage for %s / %s / %s', async (originator, source, trigger) => {
  await addTurns(originator, source, trigger)
  const { events } = await collect(true)
  const turn = events.filter(e => e.project === 'turns')
  expect(turn.map(e => e.kind)).toEqual(['tool', 'assistant'])
  expect(turn[1].tokens?.output).toBe(1)
  expect(turn.every(e => !('text' in e) && !('phraseHits' in e))).toBe(true)
})

it('resets turn attribution for user and legacy turns in interactive sessions', async () => {
  await addTurns('codex_vscode', 'vscode', 'guardian_review', 'user', 'guardian_review', undefined)
  const { events } = await collect(true)
  expect(events.filter(e => e.project === 'turns' && e.kind === 'prompt').map(e => e.text))
    .toEqual(['Thanks for turn 1', 'Thanks for turn 3'])
})

it('discovers cwds in the requested year', async () => {
  vi.setSystemTime(new Date(2027, 5, 1))
  try {
    expect(await codexCwds(dir)).toEqual(['/private-outside'])
    expect((await codexCwds(dir, 2026)).sort()).toEqual(['/u/a/web', '/u/b/archive'])
  } finally {
    vi.useRealTimers()
  }
})

it('only reads cwd from the first valid JSON row', async () => {
  const day = join(dir, 'sessions/2026/06/01')
  const header = JSON.stringify({ type: 'session_meta', payload: { cwd: '/later' } })
  await writeFile(join(day, 'no-header.jsonl'), '{}\n' + header)
  await writeFile(join(day, 'bad-line.jsonl'), 'bad\n' + header.replace('/later', '/first'))
  expect((await codexCwds(dir, 2026)).sort()).toEqual(['/first', '/u/a/web', '/u/b/archive'])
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

it('includes Jan 3 resumption in a December 20 rollout and discovers its cwd', async () => {
  const folder = join(dir, 'sessions/2025/12/20')
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, 'rollout.jsonl'), [
    { type: 'session_meta', payload: { id: 'older', cwd: '/old', originator: 'codex-tui' } },
    { type: 'event_msg', timestamp: '2026-01-03T12:00:00Z', payload: { type: 'user_message', message: 'Resumed' } },
  ].map(row => JSON.stringify(row)).join('\n'))
  expect((await collect()).raw.days['2026-01-03']?.prompts).toBe(1)
  expect(await codexCwds(dir, 2026)).toContain('/old')
})

async function snapshotTokens(readings: Partial<Record<string, number>>[]) {
  const rows = [
    { type: 'session_meta', payload: { id: 'baseline' } },
    ...readings.map(total_token_usage => ({
      type: 'event_msg', timestamp: '2026-05-03T12:00:00',
      payload: { type: 'token_count', info: { total_token_usage } },
    })),
  ]
  await writeFile(join(dir, 'sessions', '2026', 'baseline.jsonl'), rows.map(row => JSON.stringify(row)).join('\n'))
  return (await collect()).raw.days['2026-05-03'].tokens
}

it('an empty usage snapshot preserves the cumulative baseline', async () => {
  expect((await snapshotTokens([{ input_tokens: 100 }, {}, { input_tokens: 110 }])).input).toBe(110)
})

it.each([
  { middle: { output_tokens: 5 }, input: 110, output: 7 },
  { middle: { output_tokens: 0 }, input: 110, output: 12 },
  { middle: { input_tokens: 0 }, input: 210, output: 7 },
])('partial snapshots distinguish omitted counters from zero with $middle', async ({ middle, input, output }) => {
  const totals = await snapshotTokens([{ input_tokens: 100, output_tokens: 5 }, middle, { input_tokens: 110, output_tokens: 7 }])
  expect(totals).toMatchObject({ input, output })
})

it.each([
  { middle: { input_tokens: 105 }, cacheRead: 30 },
  { middle: { cached_input_tokens: 30 }, cacheRead: 30 },
  { middle: { cached_input_tokens: 35 }, cacheRead: 35 },
])('partial snapshots preserve the input split with $middle', async ({ middle, cacheRead }) => {
  const totals = await snapshotTokens([
    { input_tokens: 100, cached_input_tokens: 30, output_tokens: 5 }, middle, { input_tokens: 110, output_tokens: 7 },
  ])
  expect(totals).toMatchObject({ input: 110 - cacheRead, cacheRead, output: 7 })
})

it('a separate cache zero dedupes with the same zero on the initial gross reading', async () => {
  const folder = join(home, 'sessions/2026')
  await mkdir(folder, { recursive: true })
  async function saved(separate: boolean) {
    const first = { input_tokens: 100000, output_tokens: 5 }
    const zero = { cached_input_tokens: 0 }
    const readings = [
      ...(separate ? [first, zero] : [{ ...first, ...zero }]),
      { input_tokens: 110000, cached_input_tokens: 10000, output_tokens: 7 },
    ]
    const rows = [
      { type: 'session_meta', payload: { id: 'roll' } },
      { type: 'turn_context', payload: { model: 'gpt-5.3-codex' } },
      ...readings.map(total_token_usage => ({
        type: 'event_msg', timestamp: '2026-05-03T12:00:00Z',
        payload: { type: 'token_count', info: { total_token_usage } },
      })),
    ]
    await writeFile(join(folder, 'test.jsonl'), rows.map(row => JSON.stringify(row)).join('\n'))
    return (await collect(false, home)).raw
  }
  const separate = await saved(true), inline = await saved(false)
  for (const raw of [separate, mergeRaw(separate, inline), mergeRaw(inline, separate)]) {
    expect.soft(raw.models['gpt-5.3-codex']).toMatchObject({ input: 100000, cacheRead: 10000, output: 7 })
    expect.soft(raw.warnings).toEqual([])
  }
})

it('a positive intervening cache reading bounds an unknown prior split', async () => {
  expect(await snapshotTokens([
    { input_tokens: 100 }, { cached_input_tokens: 3 }, { cached_input_tokens: 5 },
    { input_tokens: 110, cached_input_tokens: 10 },
  ])).toMatchObject({ input: 103, cacheRead: 7 })
})

it('a gross reset without a cache reading invalidates the previous split', async () => {
  expect(await snapshotTokens([
    { input_tokens: 100, cached_input_tokens: 30, output_tokens: 5 },
    { input_tokens: 10, output_tokens: 1 },
    { input_tokens: 20, cached_input_tokens: 0, output_tokens: 2 },
  ])).toMatchObject({ input: 80, cacheRead: 30, output: 6 })
})

it('a late cache reading cannot erase gross input or output increases', async () => {
  const totals = await snapshotTokens([
    { input_tokens: 100, cached_input_tokens: 30, output_tokens: 5 },
    { input_tokens: 110, output_tokens: 6 },
    { input_tokens: 115, cached_input_tokens: 40, output_tokens: 7 },
  ])
  expect([totals.input + totals.cacheRead, totals.output]).toEqual([115, 7])
})

it('a partial reset discards even a small pending cache reading', async () => {
  expect(await snapshotTokens([
    { input_tokens: 100, cached_input_tokens: 2, output_tokens: 5 },
    { cached_input_tokens: 3 },
    { input_tokens: 10, output_tokens: 1 },
    { input_tokens: 20, cached_input_tokens: 8, output_tokens: 2 },
    { input_tokens: 30, cached_input_tokens: 9, output_tokens: 3 },
  ])).toMatchObject({ input: 117, cacheRead: 3, output: 7 })
})
