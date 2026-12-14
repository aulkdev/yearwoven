import { appendFile, chmod, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { makeClaudeCodeFixture } from '../../../fixtures/gen/claude-code.js'
import { derive } from '../../../src/core/derive.js'
import { mergeRaw } from '../../../src/core/merge.js'
import { defaultPricing } from '../../../src/core/pricing.js'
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

async function collect(includeText = false, sourceDir = dir) {
  const builder = new StatsBuilder(2026, Intl.DateTimeFormat().resolvedOptions().timeZone)
  const events: ActivityEvent[] = []
  for await (const event of claudeCodeEvents(sourceDir, {
    year: 2026, includeText, labels: new Map(),
    onWarn: m => builder.warn(m),
    onCoverage: c => builder.setCoverage('claude-code', c),
  })) {
    events.push(event)
    builder.add(event)
  }
  return { events, raw: builder.result() }
}

it('preserves raw Unicode line and paragraph separators without warnings', async () => {
  const text = 'first\u2028second\u2029third'
  const fixture = await makeClaudeCodeFixture(new Date(2026, 11, 12), false)
  try {
    const { events, raw } = await collect(true, fixture.dir)
    expect(events.filter(e => e.text === text)).toHaveLength(1)
    expect(raw.warnings).toEqual([])
  } finally {
    await rm(fixture.home, { recursive: true, force: true })
  }
})

it('transcripts: prompts exclude tool_result lines; interrupts detected; tokens deduped by message.id', async () => {
  const { events, raw } = await collect(true)
  const session = events.filter(e => e.sessionKey === '5a2a78eb52fc21ba')
  expect(session.filter(e => e.kind === 'prompt').map(e => e.text)).toEqual(['Please check this'])
  expect(session.filter(e => e.kind === 'interrupt')).toHaveLength(2)
  expect(session.filter(e => e.kind === 'assistant')).toHaveLength(2)
  expect(session.find(e => e.messageKey === 'msg-1')).toMatchObject({
    messageKey: 'msg-1', model: 'model-a', tokens: { input: 10, output: 2, cacheWrite: 3, cacheRead: 5 },
  })
  expect(session.find(e => e.messageKey === 'msg-agent')).toMatchObject({
    kind: 'assistant', tokens: { input: 10, output: 2, cacheWrite: 3, cacheRead: 5 },
  })
  expect(session.filter(e => e.kind === 'tool').map(e => e.tool).sort()).toEqual(['Edit', 'Grep', 'Read'])
  for (const event of events.filter(e => e.kind !== 'prompt')) {
    expect(event).not.toHaveProperty('text')
    expect(event).not.toHaveProperty('phraseHits')
  }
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

it('stats-cache adds estimated cache usage on top of daily input and output and skips transcript dates', async () => {
  const { raw, events } = await collect()
  expect(events.some(e => e.sessionKey === 'cache:2026-11-30')).toBe(false)
  expect(raw.days['2026-03-04']).toMatchObject({
    prompts: 0, tools: 2, tokens: { input: 80, output: 20, cacheWrite: 150, cacheRead: 400 },
  })
  expect(raw.tools).toEqual({ Read: 1, Edit: 1, Grep: 1, other: 4 })
  expect(raw.hours.reduce((a, b) => a + b)).toBe(3)
})

it('keeps the history prompt and fills tokens and tools on a history-only date', async () => {
  const { raw, events } = await collect(true)
  expect(events.filter(e => e.sessionKey === 'cache:2026-02-03').map(e => e.kind))
    .toEqual(['assistant', 'tool', 'tool'])
  expect(raw.days['2026-02-03']).toMatchObject({
    prompts: 1, tools: 2, tokens: { input: 80, output: 20, cacheWrite: 150, cacheRead: 400 },
  })
  expect(events.find(e => e.text === 'Perfect work')?.kind).toBe('prompt')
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
  expect(raw.days['2026-11-30'].interrupts).toBe(2)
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

it.each(['projects', 'history.jsonl', 'projects/sample/nested/two.jsonl'])('follows symlinked %s', async path => {
  const original = join(dir, path)
  const target = join(home, 'linked-source')
  await rename(original, target)
  await symlink(target, original, path === 'projects' ? 'dir' : 'file')
  expect((await claudeCodeCwds(dir)).sort()).toEqual(['/u/a/web', '/u/b/web', '/u/c/archive'])
})

it('streams JSONL with physical line numbers and recovers after errors', async () => {
  const path = join(home, 'sample.jsonl')
  const large = 'x'.repeat(65534) + '\u2028tail'
  await writeFile(path, JSON.stringify(large) + '\r\n\n{bad\r\nfalse')
  const bad: number[] = []
  const rows: unknown[] = []
  for await (const row of readJsonl(path, n => bad.push(n))) rows.push(row)
  expect(rows).toEqual([large, false])
  expect(bad).toEqual([3])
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
  expect(raw.models.a).toMatchObject({ input: 4, output: 3, cacheWrite: 0, cacheRead: 4 })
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

it('skips looping links with a warning and keeps other sources', async () => {
  await symlink('loop.jsonl', join(dir, 'projects', 'loop.jsonl'))
  const { events, raw } = await collect()
  expect(raw.warnings.join(' ')).toMatch(/unreadable/i)
  expect(events.length).toBeGreaterThan(0)
})

it('drops synthetic assistant messages', async () => {
  await writeFile(join(dir, 'projects', 'extra.jsonl'), JSON.stringify({ type: 'assistant', sessionId: 'demo',
    timestamp: '2026-03-20T12:00:00Z', message: { id: 'fake', model: '<synthetic>' } }))
  expect((await collect()).events.some(e => e.model === '<synthetic>')).toBe(false)
})

it('an unreadable symlink target does not prevent other transcripts loading', async () => {
  if (process.platform === 'win32' || process.getuid?.() === 0) return
  const path = join(home, 'unreadable')
  await writeFile(path, '')
  await chmod(path, 0)
  await symlink(path, join(dir, 'projects', 'bad.jsonl'))
  const { events, raw } = await collect()
  expect(raw.warnings.join(' ')).toMatch(/unreadable/i)
  expect(events.length).toBeGreaterThan(0)
})

async function pricedRequests(model: string, requests: Record<string, unknown>[]) {
  const rows = requests.map((usage, i) => JSON.stringify({
    type: 'assistant', sessionId: 'pricing', timestamp: Date.UTC(2026, 5, 1), cwd: '/u/demo',
    message: { id: 'price-' + i, model, usage },
  }))
  await writeFile(join(dir, 'projects', 'pricing.jsonl'), rows.join('\n'))
  const { raw } = await collect()
  return derive(JSON.parse(JSON.stringify(raw)), defaultPricing)
}

it('prices Haiku 5.5 per request above 100K including cache reads and writes', async () => {
  const usage = { input_tokens: 50000, cache_read_input_tokens: 40000, cache_creation_input_tokens: 10000, output_tokens: 100 }
  const s = await pricedRequests('claude-haiku-5-5', [usage, { ...usage, input_tokens: 50001 }])
  const expected = (50000 * 0.1 + 40000 * 0.01 + 10000 * 0.125 + 100 * 0.5
    + 50001 * 0.5 + 40000 * 0.05 + 10000 * 0.625 + 100 * 2.5) / 1e6
  expect(s.cost.usd).toBeCloseTo(expected, 9)
  expect(s.cost.byProject.demo).toBeCloseTo(expected, 9)
  expect(s.cost.bySource['claude-code']).toBeCloseTo(expected, 9)
})

it('prices only the one-hour share of mixed Claude cache writes at twice input', async () => {
  const s = await pricedRequests('claude-sonnet-4-6', [{
    cache_creation_input_tokens: 1000000,
    cache_creation: { ephemeral_1h_input_tokens: 400000, ephemeral_5m_input_tokens: 600000 },
  }])
  expect(s.cost.usd).toBeCloseTo(0.4 * 6 + 0.6 * 3.75, 9)
  expect(s.models.find(m => m.name === 'claude-sonnet-4-6')?.tokens.cacheWrite).toBe(1000000)
})

it('cached days keep usage without sessions, messages or cross-machine overlap', async () => {
  await rm(join(dir, 'projects'), { recursive: true })
  await rm(join(dir, 'history.jsonl'))
  const { raw } = await collect()
  const other = structuredClone(raw)
  other.warnings.push('second machine')
  const merged = mergeRaw(raw, other)
  expect.soft(merged.overlap).toBeFalsy()
  expect.soft(merged.days['2026-03-04']).toMatchObject({ sessions: [], assistant: 0, tools: 4, tokens: { input: 160 } })
  expect.soft(merged.models['model-a']).toMatchObject({ messages: 0, input: 480 })
  expect(derive(merged, defaultPricing)).toMatchObject({ sessions: 0, agentRuns: 0, toolCalls: 12 })
})

it.each([
  { timestamp: '2025-12-31T12:00:00', type: 'user', message: { content: 'Last year' } },
  { timestamp: '2026-01-02T12:00:00', type: 'assistant', message: { id: 'reply' } },
  { timestamp: '2026-01-02T12:00:00', type: 'user', message: { content: '<command-name>/help' } },
])('history survives without an accepted prompt after $timestamp $type', async row => {
  const sessionId = 'resumed'
  await writeFile(join(dir, 'projects', 'resume.jsonl'), JSON.stringify({ ...row, sessionId }))
  await appendFile(join(dir, 'history.jsonl'), JSON.stringify({ sessionId, timestamp: '2026-01-02T12:01:00', display: 'Resume work' }))
  const { events } = await collect(true)
  expect(events.find(e => e.text === 'Resume work')).toMatchObject({ kind: 'prompt', historyOnly: true })
})

it.each([undefined, {}, { service_tier: 'standard' }])(
  'counts usage once when it arrives after the first assistant chunk with %j', async usage => {
    const row = { type: 'assistant', timestamp: '2026-05-01T10:00:00', sessionId: 'chunks' }
    const message = { id: 'chunked', model: 'chunk-model', usage }
    const billed = { id: message.id, usage: { input_tokens: 42 } }
    await writeFile(join(dir, 'projects', 'chunks.jsonl'), [message, billed, billed, { ...message, id: 'unbilled' }]
      .map((message, i) => JSON.stringify({ ...row, message, timestamp: i ? '2026-05-02T10:00:00' : row.timestamp })).join('\n'))
    const { events, raw } = await collect()
    expect(events.filter(e => e.messageKey === message.id)).toHaveLength(1)
    expect.soft(raw.models[message.model]).toMatchObject({ input: 42, messages: 2 })
    expect(raw.days['2026-05-01'].tokens.input).toBe(42)
  })

it('excludes the billed date from cache when chunks cross midnight', async () => {
  await rm(join(dir, 'projects/sample'), { recursive: true })
  await rm(join(dir, 'history.jsonl'))
  const row = { type: 'assistant', sessionId: 'split', message: { id: 'm', model: 'm' } }
  await writeFile(join(dir, 'projects/split.jsonl'), [
    { ...row, timestamp: '2026-05-01T23:59:59' },
    { ...row, timestamp: '2026-05-02T00:00:01', message: { ...row.message, usage: { input_tokens: 42 } } },
  ].map(r => JSON.stringify(r)).join('\n'))
  await writeFile(join(dir, 'stats-cache.json'), JSON.stringify({
    dailyModelTokens: [{ date: '2026-05-02', tokensByModel: { m: 42 } }],
  }))
  const { raw } = await collect()
  expect.soft(raw.models.m).toMatchObject({ input: 42, messages: 1 })
  expect(raw.days['2026-05-01'].tokens.input).toBe(42)
  expect(raw.coverage['claude-code']).toEqual({ from: '2026-05-01', to: '2026-05-02', transcriptFrom: '2026-05-01' })
})

it('an unbilled first event keeps the session project separate from the stretch', async () => {
  await writeFile(join(dir, 'projects/resume.jsonl'), [
    { type: 'assistant', cwd: '/u/apple', timestamp: '2026-06-01T09:00:00', message: { id: 'm' } },
    ...['17:00', '17:15'].map(time => ({ type: 'user', cwd: '/u/pear', timestamp: '2026-06-01T' + time, message: { content: 'Continue' } })),
  ].map(row => JSON.stringify({ ...row, sessionId: 'resume' })).join('\n'))
  const { raw } = await collect()
  expect(raw.sessions[raw.projects.apple.sessions[0]]).toMatchObject({ project: 'apple', stretchProject: 'pear' })
})

it('a pending assistant keeps its source position even at a timestamp tie', async () => {
  await writeFile(join(dir, 'projects/tie.jsonl'), [
    { type: 'assistant', cwd: '/u/apple', timestamp: '2026-06-01T09:00:00', message: { id: 'pending' } },
    ...['09:00', '09:15'].map(time => ({ type: 'user', cwd: '/u/pear', timestamp: '2026-06-01T' + time, message: { content: 'Continue' } })),
  ].map(row => JSON.stringify({ ...row, sessionId: 'tie' })).join('\n'))
  const { raw } = await collect()
  expect(raw.sessions[raw.projects.apple.sessions[0]].project).toBe('apple')
})
