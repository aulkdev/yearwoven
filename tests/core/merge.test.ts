import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { hostname, tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { derive } from '../../src/core/derive.js'
import { parseStatsFile } from '../../src/core/parse-stats.js'
import { defaultPricing } from '../../src/core/pricing.js'
import { mergeRaw, mergeStatsFiles, mergeStatsWithMachines } from '../../src/core/merge.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'
import { createStatsFile, readStatsFile, writeStatsFile } from '../../src/core/stats-file.js'
import type { RawAggregates, Stats } from '../../src/core/types.js'

const date = '2026-01-01'
const start = Date.UTC(2026, 0, 1)
const builder = () => new StatsBuilder(2026, 'UTC')
const tokens = { input: 1, output: 2, cacheWrite: 3, cacheRead: 4 }

function record(b: StatsBuilder, sessionKey: string, hour: number) {
  const ts = start + hour * 3600000
  const event = { source: 'codex', sessionKey, ts, project: '__proto__' } as const
  b.add({ ...event, kind: 'prompt', phraseHits: { thanks: 1, again: 2 } })
  b.add({ ...event, kind: 'tool', tool: 'constructor' })
  b.add({ ...event, kind: 'interrupt' })
  b.add({ ...event, kind: 'assistant', ts: ts + 120000, model: '__proto__', tokens })
  b.add({ ...event, kind: 'commit', commit: { key: sessionKey, added: 5, deleted: 2 } })
}

test('every raw aggregate matches collecting the same disjoint events together', () => {
  const a = builder(), b = builder(), both = builder()
  record(a, 'a', 8)
  record(b, 'b', 1)
  record(b, 'c', 8)
  record(both, 'a', 8)
  record(both, 'b', 1)
  record(both, 'c', 8)
  const early = { from: date, to: '2026-01-10', transcriptFrom: '2026-01-04' }
  const late = { from: '2026-01-03', to: '2026-01-18', transcriptFrom: '2026-01-06' }
  a.setCoverage('codex', late)
  b.setCoverage('codex', early)
  both.setCoverage('codex', { ...early, to: late.to })
  a.warn('first')
  b.warn('second')
  both.warn('[aaaaaaaa] first')
  both.warn('[bbbbbbbb] second')
  const left = a.result(), right = b.result()
  expect(left.days[date].midnightPrompt).toBe(false)
  const before = structuredClone([left, right])
  const merged = mergeStatsFiles([
    { ...createStatsFile(left, 'test'), machine: 'aaaaaaaa' },
    { ...createStatsFile(right, 'test'), machine: 'bbbbbbbb' },
  ])
  const expected = both.result()
  expect(derive(merged, { asOf: '', models: [] }).biggestDay.activeMinutes).toBe(30)
  expect(Object.keys(merged).sort()).toEqual(Object.keys(expected).sort())
  for (const key of Object.keys(expected) as (keyof RawAggregates)[])
    expect(merged[key], key).toEqual(expected[key])
  expect([left, right]).toEqual(before)
})

test('merge sums days, unions session ids (same session on both → once), unions commitKeys per project', () => {
  const a = builder(), b = builder()
  record(a, 'shared', 8)
  record(b, 'shared', 1)
  record(a, 'a', 9)
  record(b, 'b', 9)
  const event = { source: 'codex', sessionKey: 'shared', ts: start + 75 * 60000 } as const
  b.add({ ...event, kind: 'prompt' })
  a.add({ ...event, ts: start + 481 * 60000, kind: 'tool' })
  const left = a.result(), right = b.result()
  // Legacy files have only project-level line totals.
  delete left.projects.__proto__.commitLines
  delete right.projects.__proto__.commitLines
  left.projects.__proto__.added = 20
  right.projects.__proto__.deleted = 12
  const merged = mergeRaw(left, right)
  expect(merged.days[date]).toMatchObject({
    sessions: ['a', 'b', 'shared'], prompts: 5, tools: 5, minutes: 21, midnightPrompt: true,
  })
  expect(merged.sessions.shared).toEqual({
    first: start + 3600000, last: start + 482 * 60000, minutes: 15, transcriptMinutes: 15,
    start: '2026-01-01T01:00', activity: [1, 1], stretchPrompts: 2,
    source: 'codex', project: '__proto__', prompts: 2, tools: 2, interrupts: 1,
  })
  expect(merged.projects.__proto__).toMatchObject({
    sessions: ['a', 'b', 'shared'], days: [date], commitKeys: ['a', 'b', 'shared'],
    added: 20, deleted: 12, prompts: 4, tools: 4,
  })
  expect(merged.warnings).toEqual(['1 sessions appear in more than one stats file; their per-day counts may be doubled'])
  expect(mergeRaw(right, left)).toEqual(merged)
})

test('merge is commutative and associative', () => {
  // Disjoint machines with a common clock, shared projects and overlapping dates.
  let seed = 12345
  function random(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor(seed / 2 ** 32 * n)
  }
  function randomRaw(id: string) {
    const b = builder()
    for (let i = random(10); i >= 0; i--) {
      const hour = random(72)
      record(b, id + i, hour)
      b.add({ kind: 'assistant', ts: start + hour * 3600000, source: 'claude-code',
        sessionKey: id + 'other' + i, model: 'm' + random(3), tokens })
    }
    return b.result()
  }
  for (let i = 0; i < 20; i++) {
    const a = randomRaw('a'), b = randomRaw('b'), c = randomRaw('c')
    expect(mergeRaw(a, b)).toEqual(mergeRaw(b, a))
    expect(mergeRaw(mergeRaw(a, b), c)).toEqual(mergeRaw(a, mergeRaw(b, c)))
  }
})

test('derive(merge) streak spans days only active on the other machine', () => {
  const a = builder(), b = builder()
  record(a, 'a', 1)
  record(b, 'b', 25)
  record(a, 'c', 49)
  const stats = derive(mergeRaw(a.result(), b.result()), { asOf: '', models: [] })
  expect(stats.longestStreak).toEqual({ days: 3, from: date, to: '2026-01-03' })
  expect(stats.midnightDays).toBe(3)
})

test('rejects different years', () => {
  expect(() => mergeRaw(builder().result(), new StatsBuilder(2025, 'UTC').result())).toThrow(/year/i)
})

test('warnings concatenated with machine prefix', () => {
  const files = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc'].map((machine, i) => {
    const b = new StatsBuilder(2026, i ? 'Europe/Berlin' : 'UTC')
    b.warn('notice')
    record(b, 'one', 5)
    record(b, 'two', 6)
    return { ...createStatsFile(b.result(), 'test'), machine }
  })
  const merged = mergeStatsFiles(files)
  expect(merged.timeZone).toBe('UTC')
  expect(merged.warnings).toEqual([
    '[aaaaaaaa] notice', '[bbbbbbbb] notice',
    '2 sessions appear in more than one stats file; their per-day counts may be doubled',
    expect.stringMatching(/time zone.*UTC/i),
  ])
})

test('keeps per-source coverage and usage separate, including missing transcript dates', () => {
  const a = builder(), b = builder()
  const coverage = { from: date, to: date }
  a.setCoverage('codex', coverage)
  b.setCoverage('codex', { ...coverage, transcriptFrom: date })
  b.setCoverage('claude-code', coverage)
  for (const source of ['claude-code', 'codex'] as const)
    b.add({ source, kind: 'assistant', sessionKey: source, ts: start, model: 'm', tokens })
  a.add({ source: 'codex', kind: 'assistant', sessionKey: 's', ts: start, model: 'm', tokens })
  const merged = mergeRaw(a.result(), b.result())
  expect(merged.coverage).toEqual({ codex: { ...coverage, transcriptFrom: date }, 'claude-code': coverage })
  expect(merged.tokensBySource).toEqual({
    codex: { m: { input: 2, output: 4, cacheWrite: 6, cacheRead: 8 } }, 'claude-code': { m: tokens },
  })
})

test('stats file round trips with a hashed machine ID and rejects incompatible envelopes', async ({ onTestFinished }) => {
  const dir = await mkdtemp(join(tmpdir(), 'yearwoven-'))
  onTestFinished(() => rm(dir, { recursive: true, force: true }))
  const path = join(dir, 'stats.json')
  const b = builder()
  record(b, 's', 7)
  const file = createStatsFile(b.result(), 'test')
  expect(file).toEqual({
    kind: 'yearwoven.stats', schemaVersion: 1, tool: 'test', raw: b.result(),
    generatedAt: expect.any(String), machines: [file.machine], machine: createHash('sha256').update(hostname()).digest('hex').slice(0, 8),
  })
  await writeStatsFile(path, file)
  expect(await readStatsFile(path)).toEqual(file)
  await writeFile(path, JSON.stringify({ ...file, kind: 'yearwoven.digest' }))
  await expect(readStatsFile(path)).rejects.toThrow(/yearwoven\.stats/)
  await writeFile(path, JSON.stringify({ ...file, schemaVersion: 2 }))
  await expect(readStatsFile(path)).rejects.toThrow(/schemaVersion.*1/)
})

test('raw warnings use positional machine labels when file IDs are unavailable', () => {
  const a = builder(), b = builder()
  a.warn('first')
  b.warn('second')
  expect(mergeRaw(a.result(), b.result()).warnings).toEqual(['[machine A] first', '[machine B] second'])
  expect(() => mergeStatsFiles([])).toThrow(/at least one stats file/)
})

test('rejects incomplete stats instead of silently dropping required aggregates', async ({ onTestFinished }) => {
  const dir = await mkdtemp(join(tmpdir(), 'yearwoven-'))
  onTestFinished(() => rm(dir, { recursive: true, force: true }))
  const path = join(dir, 'stats.json')
  const b = builder()
  record(b, 's', 7)
  const file = createStatsFile(b.result(), 'test')
  for (const invalid of [
    ...[undefined, 0, '0'.repeat(23), 'x'.repeat(24)].map(slots => ({ ...file, raw: { ...file.raw, days: { [date]: { ...file.raw.days[date], slots } } } })),
    { ...file, machine: undefined },
    { ...file, raw: { ...file.raw, tokensBySource: undefined } },
    { ...file, raw: { ...file.raw, sessions: { s: { ...file.raw.sessions.s, minutes: undefined } } } },
    { ...file, raw: { ...file.raw, days: { [date]: { ...file.raw.days[date], midnightPrompt: undefined } } } },
  ]) {
    await writeFile(path, JSON.stringify(invalid))
    await expect(readStatsFile(path)).rejects.toThrow(/Incomplete yearwoven.stats/)
  }
})

test('only machine IDs common to every copy of a merged history are required', () => {
  const x = builder(), y = builder()
  record(x, 'x', 1)
  record(y, 'y', 2)
  const shared = x.result(), merged = y.result()
  const files = [
    { raw: shared, machine: 'a' },
    { raw: shared, machine: 'b' },
    { raw: merged, machine: 'first', machines: ['a', 'b', 'd'] },
    { raw: merged, machine: 'second', machines: ['b', 'c'] },
  ]
  // Both copies require b. The smaller copy adds only c, so a is unnecessary.
  for (const order of [files, [...files].reverse()])
    expect.soft(mergeStatsWithMachines(order).machines).toEqual(['b', 'c'])
})

test('identical synced aggregates count once regardless of machine', () => {
  const b = builder()
  record(b, 'a', 8)
  const raw = b.result()
  expect(mergeRaw(raw, structuredClone(raw))).toEqual(raw)
})

test('commit keys are global across renamed checkouts in either order', () => {
  const b = builder()
  record(b, 'a', 8)
  const raw = b.result()
  const renamed = structuredClone(raw)
  renamed.projects = { alternate: renamed.projects.__proto__ }
  for (const merged of [mergeRaw(raw, renamed), mergeRaw(renamed, raw)]) {
    expect(derive(merged, { asOf: '', models: [] }).commits).toEqual({ count: 1, added: 5, deleted: 2 })
    expect(merged.projects.__proto__.commitKeys).toEqual(['a'])
  }
})

test('a legacy gap cannot displace a measured stretch of the same session', () => {
  const a = builder(), b = builder()
  record(a, 's', 1)
  record(b, 's', 1)
  const old = a.result(), current = b.result()
  delete old.sessions.s.stretchPrompts
  old.sessions.s.last += 86400000
  old.sessions.s.elapsedMinutes = 1442
  for (const raw of [mergeRaw(old, current), mergeRaw(current, old)])
    expect(derive(raw, { asOf: '', models: [] }).longestSession.minutes).toBe(2)
})

test('merging distant recordings keeps the winning pre-dial span', () => {
  const a = builder(), b = builder()
  record(a, 's', 1)
  a.add({ source: 'codex', sessionKey: 's', kind: 'assistant', ts: start + 65 * 60000 })
  record(b, 's', 10)
  const old = a.result(), current = b.result()
  delete old.sessions.s.stretchPrompts
  delete old.sessions.s.start
  delete old.sessions.s.activity
  for (const raw of [mergeRaw(old, current), mergeRaw(current, old)])
    expect(derive(raw, { asOf: '', models: [] }).longestSession.minutes).toBe(5)
})

test('merging a legacy duplicate preserves one coherent clock and activity without summing it', () => {
  const a = builder(), b = builder()
  record(a, 's', 5)
  record(b, 's', 5)
  const old = a.result(), current = b.result()
  delete old.sessions.s.stretchPrompts
  delete old.sessions.s.start
  delete old.sessions.s.activity
  for (const raw of [mergeRaw(old, current), mergeRaw(current, old)])
    expect(derive(raw, { asOf: '', models: [] }).longestSession).toMatchObject({
      start: '2026-01-01T05:00', activity: [1], prompts: 1,
    })
})

test('overlapping traces keep the best matching recording regardless of grouping', () => {
  function recording(hour: number, minutes: number, prompts: number) {
    const b = builder()
    const ts = start + hour * 3600000
    const event = { source: 'codex', sessionKey: 's', ts } as const
    for (let i = 0; i < prompts; i++) b.add({ ...event, kind: 'prompt' })
    b.add({ ...event, kind: 'assistant', ts: ts + minutes * 60000 })
    return b.result()
  }
  const short = recording(1, 5, 5), sparse = recording(2, 20, 1), rich = recording(3, 20, 3)
  const left = mergeRaw(mergeRaw(short, sparse), rich)
  const right = mergeRaw(short, mergeRaw(sparse, rich))
  for (const raw of [left, right])
    expect(raw.sessions.s).toMatchObject({ minutes: 20, start: '2026-01-01T03:00', activity: [3, 0] })
})

test('splits only unattributed priced usage by local daily prompts across merged machines', () => {
  const a = new StatsBuilder(2026, 'America/New_York'), b = new StatsBuilder(2026, 'America/New_York')
  const event = { source: 'claude-code', sessionKey: 'cache', ts: Date.UTC(2026, 0, 3, 1) } as const
  const usage = { ...event, kind: 'assistant', model: 'm', tokens: { ...tokens, input: 12_000_000 } } as const
  a.add(usage)
  b.add({ ...usage, project: 'rose', sessionKey: 'exact' })
  b.add({ ...usage, model: 'unpriced' })
  b.add({ ...usage, ts: Date.UTC(2026, 0, 4, 12) }) // no prompts
  for (const project of ['rose', 'rose', 'rose', '__proto__'])
    b.add({ ...event, ts: Date.UTC(2026, 0, 2, 23), kind: 'prompt', historyOnly: project === 'rose', sessionKey: project, project })
  a.add({ ...event, ts: Date.UTC(2026, 0, 3, 6), kind: 'prompt', sessionKey: 'next', project: 'next' })
  const table = { asOf: '', models: [{ match: '^m$', source: 'test', input: 1, output: 0, cacheRead: 0, cacheWrite: 0 }] }
  const raw = mergeRaw(a.result(), b.result())
  const stats = derive(JSON.parse(JSON.stringify(raw)), table)
  expect(stats.cost).toMatchObject({ usd: 36, unpriced: ['unpriced'] })
  expect(stats.cost.byProject.rose).toBe(21)
  expect(stats.cost.byProject.__proto__).toBe(3)
  expect(stats.projects).toEqual(expect.arrayContaining([
    expect.objectContaining({ label: 'rose', costUsd: 21, costEstimated: true }),
    expect.objectContaining({ label: 'next', costUsd: 0, costEstimated: false }),
  ]))
  for (const day of Object.values(raw.days)) {
    delete day.promptsByProject
    delete day.unlinkedByModel
    delete day.usageBySource
  }
  expect(derive(raw, table).cost.byProject.rose).toBe(12)
})

test('a transcript takes precedence over history of the same session in either merge order', () => {
  const a = builder(), b = builder()
  const prompt = { source: 'claude-code', kind: 'prompt', sessionKey: 'same', ts: start } as const
  a.add({ ...prompt, historyOnly: true })
  a.add({ ...prompt, historyOnly: true, ts: start + 3600000 })
  b.add(prompt)
  b.add({ ...prompt, kind: 'assistant', ts: start + 900000 })
  for (const raw of [mergeRaw(a.result(), b.result()), mergeRaw(b.result(), a.result())]) {
    const { longestSession } = derive(raw, { asOf: '', models: [] })
    expect(longestSession.lowerBound).toBeUndefined()
    expect(longestSession).toMatchObject({ minutes: 15, start: '2026-01-01T00:00', activity: [1, 0] })
  }
})

test('daily estimates follow their own source across machines and preserve legacy pools', () => {
  const a = builder(), b = builder()
  const usage = { ...tokens, input: 12_000_000 }
  const cache = { source: 'claude-code', kind: 'assistant', sessionKey: 'cache', ts: start, model: 'm', tokens: usage } as const
  a.add(cache)
  b.add({ kind: 'prompt', ts: start, sessionKey: 'a', source: 'claude-code', project: 'codex', historyOnly: true })
  b.add({ kind: 'prompt', ts: start, sessionKey: 'b', source: 'codex', project: 'rose' })
  const table = { asOf: '', models: [{ match: '^m$', source: 'test', input: 1, output: 0, cacheRead: 0, cacheWrite: 0 }] }
  const claudeOnly = derive(mergeRaw(a.result(), b.result()), table)
  expect(claudeOnly.cost).toMatchObject({ usd: 12, byProject: { codex: 12, rose: 0 } })
  expect(claudeOnly.projects.find(p => p.label === 'rose')?.costEstimated).toBe(false)
  a.add({ ...cache, source: 'codex', sessionKey: 'other', tokens: { ...tokens, input: 3_000_000 } })
  for (const raw of [mergeRaw(a.result(), b.result()), mergeRaw(b.result(), a.result())]) {
    const file = parseStatsFile(JSON.parse(JSON.stringify(createStatsFile(raw, 'test'))))
    const { cost } = derive(file.raw, table)
    expect.soft(cost.byProject).toEqual({ codex: 12, rose: 3 })
    expect(Object.values(cost.byProject).reduce((a, b) => a + b)).toBe(cost.usd)
  }
  const legacy = structuredClone(a.result())
  const day = legacy.days[date]
  delete day.usageBySource
  day.promptsByProject = { rose: 2, codex: 1 }
  day.unlinkedByModel = { m: { ...tokens, input: 15_000_000 } }
  legacy.projects = b.result().projects
  expect(derive(parseStatsFile(createStatsFile(legacy, 'test')).raw, table).cost.byProject).toEqual({ rose: 10, codex: 5 })
  expect(derive(mergeRaw(legacy, mergeRaw(a.result(), b.result())), table).cost.byProject).toEqual({ rose: 13, codex: 17 })
})

test('stats validation checks sources, project labels and token counts inside daily estimates', () => {
  const b = builder()
  record(b, 's', 2)
  const file = createStatsFile(b.result(), 'test')
  for (const usageBySource of [{ other: {} }, { codex: { promptsByProject: { missing: 1 } } },
    { codex: { promptsByProject: { ['__proto__']: -1 } } },
    { 'claude-code': { unlinkedByModel: { m: { ...tokens, input: -1 } } } }]) {
    const day = { ...file.raw.days[date], usageBySource }
    expect.soft(() => parseStatsFile({ ...file, raw: { ...file.raw, days: { [date]: day } } })).toThrow(/Incomplete/)
  }
})

test('a merged dial keeps the prompt count of its winning stretch', () => {
  const a = builder(), b = builder()
  const event = { kind: 'prompt', sessionKey: 's', source: 'codex', ts: start } as const
  for (let i = 0; i < 4; i++) a.add(event)
  for (const min of [0, 600, 615]) b.add({ ...event, ts: start + min * 60000 })
  const raw = mergeRaw(a.result(), b.result())
  expect(raw.sessions.s.prompts).toBe(4)
  expect(derive(raw, { asOf: '', models: [] }).longestSession).toMatchObject({
    minutes: 15, prompts: 2, start: '2026-01-01T10:00', activity: [1, 1],
  })
})

test('merges long requests and hourly writes without changing input histories', () => {
  function history(sessionKey: string) {
    const b = builder()
    const counts = { input: 0, output: 0, cacheRead: 0, cacheWrite: 1000000, cacheWrite1h: 400000 }
    b.add({ source: 'claude-code', kind: 'assistant', ts: start, sessionKey, project: 'demo',
      model: 'claude-haiku-5-5', tokens: { ...counts, longContext: counts } })
    return b.result()
  }
  const a = history('a'), b = history('b')
  const before = structuredClone([a, b])
  const s = derive(mergeRaw(a, b), defaultPricing)
  expect([a, b]).toEqual(before)
  expect(s.cost.byProject.demo).toBeCloseTo(2 * (0.4 + 0.6 * 0.625), 9)
  expect(s.tokens).toEqual({ input: 0, output: 0, cacheRead: 0, cacheWrite: 2000000, total: 2000000 })
})

test('parses legacy stats and merges them with hourly writes and long requests in either order', () => {
  const legacy = builder(), current = builder()
  const model = 'claude-haiku-5-5'
  const event = { source: 'claude-code', kind: 'assistant', ts: start, project: 'demo', model } as const
  const old = { input: 0, output: 0, cacheRead: 0, cacheWrite: 1000000 }
  const counts = { ...old, cacheWrite1h: 400000 }
  legacy.add({ ...event, sessionKey: 'a', tokens: old })
  current.add({ ...event, sessionKey: 'b', tokens: { ...counts, longContext: counts } })
  const file = JSON.stringify(createStatsFile(legacy.result(), 'test'))
  expect(file).not.toMatch(/cacheWrite1h|longContext/)
  const a = parseStatsFile(JSON.parse(file)).raw, b = current.result()
  for (const raw of [mergeRaw(a, b), mergeRaw(b, a)]) {
    expect(raw.tokensBySource['claude-code']?.[model]).toEqual({ ...counts, cacheWrite: 2000000, longContext: counts })
    const stats = derive(raw, defaultPricing)
    expect(stats.tokens.total).toBe(2000000)
    expect(stats.cost.byProject.demo).toBeCloseTo(0.125 + 0.4 + 0.6 * 0.625, 9)
  }
})

test('synced v1 histories retain richer pricing once in either order', () => {
  function history(machine: string, rich: boolean) {
    const b = builder()
    const event = { source: 'claude-code', sessionKey: 'same', ts: start, project: 'demo' } as const
    b.add({ ...event, kind: 'prompt' })
    b.add({ ...event, kind: 'prompt', ts: start + 60000 })
    const counts = { input: 100001, output: 0, cacheWrite: 0, cacheRead: 0 }
    b.add({ ...event, kind: 'assistant', model: 'claude-haiku-5-5',
      tokens: rich ? { ...counts, longContext: counts } : counts })
    b.add({ ...event, project: undefined, kind: 'assistant', model: 'longContext',
      tokens: rich ? { ...tokens, cacheWrite1h: 2 } : tokens })
    return parseStatsFile(JSON.parse(JSON.stringify({ ...createStatsFile(b.result(), 'test', [machine]), machine })))
  }
  const old = history('a', false), current = history('b', true)
  for (const files of [[old, current], [current, old]]) {
    const { raw, machines } = mergeStatsWithMachines(files)
    expect.soft(machines).toHaveLength(1)
    expect.soft(derive(raw, defaultPricing).prompts).toBe(2)
    expect.soft(derive(raw, defaultPricing).cost.usd).toBeCloseTo(0.0500005, 9)
    expect.soft(raw).toEqual(current.raw)
  }
  const other = structuredClone(current)
  other.raw.models.longContext.cacheWrite1h = 1
  expect(mergeStatsFiles([current, other]).overlap).toBe(true)
  expect(mergeStatsFiles([old, current, other]).days[date].prompts).toBe(6)
  const distinct = structuredClone(old)
  distinct.raw.tools.cacheWrite1h = 1
  expect(mergeStatsFiles([current, distinct]).overlap).toBe(true)
})

test('rejects invalid pricing subsets in every stats token pool', () => {
  const b = builder()
  record(b, 'a', 8)
  const file = createStatsFile(b.result(), 'test')
  const day = file.raw.days[date]
  day.unlinkedByModel = { model: { ...tokens } }
  day.usageBySource!.codex!.unlinkedByModel = { model: { ...tokens } }
  expect(() => parseStatsFile(file)).not.toThrow()
  for (const pool of [file.raw.models.__proto__, file.raw.tokensBySource.codex!.__proto__,
    file.raw.projects.__proto__.tokensByModel.__proto__, day.tokens, day.unlinkedByModel.model,
    day.usageBySource!.codex!.unlinkedByModel.model]) {
    pool.longContext = { ...tokens, input: 1000000 }
    expect.soft(() => parseStatsFile(file)).toThrow(/Incomplete yearwoven.stats/)
    delete pool.longContext
  }
  day.tokens = { ...tokens, cacheWrite1h: 2, longContext: { ...tokens, cacheWrite1h: 2 } }
  expect(() => parseStatsFile(file)).not.toThrow()
  for (const invalid of [
    { cacheWrite1h: 4 }, { cacheWrite1h: -1 }, { cacheWrite1h: 0.5 }, { cacheWrite1h: null },
    { longContext: null }, { longContext: {} }, { longContext: { ...tokens, output: -1 } },
    { longContext: { ...tokens, cacheRead: 0.5 } }, { longContext: { ...tokens, cacheWrite: 4 } },
    { cacheWrite1h: 1, longContext: { ...tokens, cacheWrite1h: 2 } },
    { cacheWrite1h: 2, longContext: { ...tokens, cacheWrite: 1, cacheWrite1h: 2 } },
    { cacheWrite1h: 2, longContext: { ...tokens, cacheWrite1h: 1 } },
    { input: Number.MAX_SAFE_INTEGER + 1 },
  ]) {
    day.tokens = Object.assign({ ...tokens }, invalid)
    expect.soft(() => parseStatsFile(file)).toThrow(/Incomplete yearwoven.stats/)
  }
})

test('a background recording cannot take a human dial in either merge order', () => {
  const a = builder(), b = builder()
  const event = { source: 'codex', sessionKey: 's' } as const
  a.add({ ...event, kind: 'prompt', ts: start })
  a.add({ ...event, kind: 'assistant', ts: start + 5 * 60000 })
  b.add({ ...event, kind: 'tool', ts: start + 10 * 60000 })
  b.add({ ...event, kind: 'assistant', ts: start + 30 * 60000 })
  const human = a.result(), background = b.result()
  for (const raw of [mergeRaw(human, background), mergeRaw(background, human)]) {
    expect(raw.sessions.s).toMatchObject({ prompts: 1, tools: 1 })
    expect.soft(derive(raw, { asOf: '', models: [] }).longestSession).toMatchObject({
      minutes: 5, prompts: 1, start: '2026-01-01T00:00', activity: [1],
    })
  }
})

test('measured history survives a gapped transcript without making the session history-only', () => {
  const a = builder(), b = builder(), c = builder()
  const event = { source: 'claude-code', sessionKey: 's', kind: 'prompt' } as const
  for (const minute of [0, 15, 421]) {
    const ts = start + minute * 60000
    a.add({ ...event, ts })
    b.add({ ...event, ts, historyOnly: true })
  }
  c.add({ ...event, ts: start })
  c.add({ ...event, ts: start + 5 * 60000 })
  const old = a.result(), history = b.result()
  delete old.sessions.s.stretchPrompts
  old.sessions.s.elapsedMinutes = 421
  const pricing = { asOf: '', models: [] }
  expect(derive(old, pricing).longestSession.prompts).toBe(0)
  expect(derive(history, pricing).longestSession).toMatchObject({ minutes: 15, prompts: 2, lowerBound: true })
  for (const raw of [mergeRaw(old, history), mergeRaw(history, old)]) {
    const saved = parseStatsFile(createStatsFile(raw, 'test')).raw
    expect(saved.sessions.s.historyOnly).toBeUndefined()
    expect.soft(derive(saved, pricing).longestSession).toEqual(derive(history, pricing).longestSession)
    expect(derive(mergeRaw(saved, c.result()), pricing).longestSession.minutes).toBe(5)
  }
})

test('growth keeps transcript minutes when measured history wins the dial in either merge order', () => {
  const a = builder(), b = builder()
  a.setCoverage('claude-code', { from: date, transcriptFrom: date, to: '2026-12-31' })
  const event = { source: 'claude-code', sessionKey: 's', kind: 'prompt' } as const
  for (const minute of [0, 15, 421]) {
    const ts = start + minute * 60000
    a.add({ ...event, ts })
    b.add({ ...event, ts, historyOnly: true })
  }
  a.add({ ...event, kind: 'assistant', ts: start + 25 * 60000 })
  for (const minute of [0, 20])
    a.add({ ...event, sessionKey: 'late', ts: Date.UTC(2026, 11, 15, 0, minute) })
  const old = a.result(), history = b.result()
  delete old.sessions.s.stretchPrompts
  old.sessions.s.elapsedMinutes = 421
  const pricing = { asOf: '', models: [] }
  const expected = { early: 25, late: 20 }
  expect(derive(old, pricing).growth.sessionMinutes).toEqual(expected)
  expect(history.sessions.s.minutes).toBe(15)
  const longer = builder()
  for (const minute of [0, 15, 30])
    longer.add({ ...event, ts: start + minute * 60000, historyOnly: true })
  for (const raw of [mergeRaw(old, history), mergeRaw(history, old)]) {
    const saved = parseStatsFile(createStatsFile(raw, 'test')).raw
    expect(saved.sessions.s.stretchHistoryOnly).toBe(true)
    expect.soft(derive(saved, pricing).growth.sessionMinutes).toEqual(expected)
    const again = derive(mergeRaw(saved, longer.result()), pricing)
    expect(again.longestSession).toMatchObject({ minutes: 30, lowerBound: true })
    expect.soft(again.growth.sessionMinutes).toEqual(expected)
  }
})

test.each([25, 0, undefined])('a saved mixed history dial only persists known transcript minutes (%s)', minutes => {
  const event = { source: 'claude-code', sessionKey: 's', kind: 'prompt' } as const
  function gapped(active: number) {
    const b = builder()
    b.setCoverage('claude-code', { from: date, transcriptFrom: date, to: '2026-12-31' })
    for (const minute of [0, active, 421]) b.add({ ...event, ts: start + minute * 60000 })
    for (const minute of [0, 27]) b.add({ ...event, sessionKey: 'late', ts: Date.UTC(2026, 11, 15, 0, minute) })
    const raw = b.result()
    delete raw.sessions.s.stretchPrompts
    raw.sessions.s.elapsedMinutes = 421
    return raw
  }
  const b = builder()
  for (const minute of [0, 30]) b.add({ ...event, ts: start + minute * 60000, historyOnly: true })
  const history = b.result()
  const mixed = mergeRaw(gapped(15), history)
  delete mixed.sessions.s.transcriptMinutes // Older saves kept only the history dial.
  const saved = parseStatsFile(JSON.parse(JSON.stringify(createStatsFile(mixed, 'test')))).raw
  const other = minutes === undefined ? history : gapped(minutes)
  for (const raw of [mergeRaw(saved, other), mergeRaw(other, saved)]) {
    expect(raw.sessions.s).toMatchObject({ stretchHistoryOnly: true, minutes: 30 })
    if (minutes === undefined) expect.soft(raw.sessions.s).not.toHaveProperty('transcriptMinutes')
    else {
      expect.soft(raw.sessions.s.transcriptMinutes).toBe(minutes)
      expect.soft(derive(raw, { asOf: '', models: [] }).growth.sessionMinutes).toEqual({ early: minutes, late: 27 })
    }
  }
})

test('every merge permutation keeps the maximum known transcript time and the winning dial', () => {
  const event = { source: 'claude-code', sessionKey: 's' } as const
  const pricing = { asOf: '', models: [] }
  function recording(prompts: number[], kind: 'current' | 'history' | 'legacy' = 'current', assistant?: number) {
    const b = builder()
    for (const minute of prompts)
      b.add({ ...event, kind: 'prompt', ts: start + minute * 60000, historyOnly: kind === 'history' })
    if (assistant !== undefined) b.add({ ...event, kind: 'assistant', ts: start + assistant * 60000 })
    const raw = b.result()
    if (kind === 'legacy') {
      delete raw.sessions.s.stretchPrompts
      raw.sessions.s.elapsedMinutes = 421
    }
    return raw
  }
  function* permutations(keys: string[]): Generator<string[]> {
    if (!keys.length) yield []
    for (const key of keys)
      for (const rest of permutations(keys.filter(k => k !== key))) yield [key, ...rest]
  }
  function check(inputs: Record<string, RawAggregates>, minutes: number | undefined, dial: Stats['longestSession'], late = 20) {
    const december = builder()
    december.setCoverage('claude-code', { from: date, transcriptFrom: date, to: '2026-12-31' })
    for (const minute of [0, late])
      december.add({ ...event, kind: 'prompt', sessionKey: 'late', ts: Date.UTC(2026, 11, 15, 0, minute) })
    for (const order of permutations(Object.keys(inputs))) {
      const label = order.join(' → ')
      const raw = order.map(key => inputs[key]).reduce((a, b) =>
        parseStatsFile(JSON.parse(JSON.stringify(createStatsFile(mergeRaw(a, b), 'test')))).raw)
      expect.soft(raw.sessions.s.transcriptMinutes, label).toBe(minutes)
      // Check the January dial before December can win longest session.
      expect.soft(derive(raw, pricing).longestSession, label).toEqual(dial)
      const { growth } = derive(mergeRaw(raw, december.result()), pricing)
      expect.soft(growth.sessionMinutes, label).toEqual(minutes === undefined ? { early: 0, late: 0 } : { early: minutes, late })
    }
  }

  const full = recording([0, 15, 25, 421], 'legacy'), prefix = recording([0, 15])
  const midnight = '2026-01-01T00:00'
  const prefixDial = { minutes: 15, prompts: 2, start: midnight, activity: [1, 1] }
  check({ full, prefix }, 25, prefixDial)

  const gap = recording([0, 15, 421], 'legacy'), history = recording([0, 15, 421], 'history')
  const short = recording([0, 5])
  check({ gap, history }, 15, { ...prefixDial, lowerBound: true })
  check({ gap, history, short }, 15, { minutes: 5, prompts: 2, start: midnight, activity: [2] })

  const withAssistant = recording([0, 15, 421], 'legacy', 25), longer = recording([0, 15, 30], 'history')
  const historyDial = { minutes: 30, prompts: 3, start: midnight, activity: [1, 1, 1], lowerBound: true }
  check({ history, longer }, undefined, historyDial)
  check({ withAssistant, history }, 25, { ...prefixDial, lowerBound: true })
  check({ withAssistant, history, longer }, 25, historyDial)
  check({ full, prefix, history, longer }, 25, prefixDial)

  const mixed = mergeRaw(gap, longer)
  delete mixed.sessions.s.transcriptMinutes // Round-1 mixed save.
  check({ mixed, full }, 25, historyDial, 27)
  check({ mixed, zero: recording([0, 0, 421], 'legacy') }, 0, historyDial, 27)
  check({ mixed, history }, undefined, historyDial, 27)

  const background = builder()
  background.add({ ...event, kind: 'tool', ts: start + 10 * 60000 })
  background.add({ ...event, kind: 'assistant', ts: start + 30 * 60000 })
  check({ human: recording([0], 'current', 5), background: background.result() }, 5,
    { minutes: 5, prompts: 1, start: midnight, activity: [1] })
  check({ longer, background: background.result() }, undefined, historyDial)

  const preDial = recording([0, 60])
  delete preDial.sessions.s.stretchPrompts
  delete preDial.sessions.s.elapsedMinutes
  delete preDial.sessions.s.start
  delete preDial.sessions.s.activity
  check({ preDial, current: recording([600, 601, 602, 603, 604, 605]) }, 5, { minutes: 45, prompts: 2 })
})

test('a pre-dial winner keeps its own prompts separately from the merged maximum', () => {
  const a = builder(), b = builder()
  const event = { source: 'codex', sessionKey: 's', kind: 'prompt' } as const
  for (const minute of [0, 60]) a.add({ ...event, ts: start + minute * 60000 })
  for (let minute = 600; minute < 606; minute++) b.add({ ...event, ts: start + minute * 60000 })
  const old = a.result(), current = b.result()
  delete old.sessions.s.stretchPrompts
  delete old.sessions.s.elapsedMinutes
  delete old.sessions.s.start
  delete old.sessions.s.activity
  for (const raw of [mergeRaw(old, current), mergeRaw(current, old)]) {
    expect(raw.sessions.s.prompts).toBe(6)
    expect(raw.sessions.s.stretchPrompts).toBeUndefined()
    expect.soft(derive(raw, { asOf: '', models: [] }).longestSession).toMatchObject({ minutes: 45, prompts: 2 })
  }
})

test('stats reject malformed merged recording metadata', () => {
  const b = builder()
  record(b, 's', 1)
  const file = createStatsFile(b.result(), 'test')
  for (const extra of [
    { transcriptMinutes: 'private' }, { transcriptMinutes: -1 }, { transcriptMinutes: Infinity },
    { stretchHistoryOnly: 'private' }, { legacyPrompts: -1 }, { legacyPrompts: 2 },
  ]) {
    const sessions = { s: { ...file.raw.sessions.s, ...extra } }
    expect.soft(() => parseStatsFile({ ...file, raw: { ...file.raw, sessions } })).toThrow(/Incomplete/)
  }
})

test('reordering day keys preserves one history even across pricing upgrades', () => {
  const b = builder()
  record(b, 'first', 1)
  record(b, 'second', 25)
  const raw = b.result()
  const reordered = structuredClone(raw)
  reordered.days = Object.fromEntries(Object.entries(raw.days).reverse())
  expect.soft(mergeRaw(raw, reordered).days[date].prompts).toBe(1)
  reordered.days[date].tokens.cacheWrite1h = 1
  expect(mergeRaw(raw, reordered).days[date]).toMatchObject({ prompts: 1, tokens: { cacheWrite1h: 1 } })
})

test('mixed time zones use UTC for Growth in either order', () => {
  const a = builder(), b = new StatsBuilder(2026, 'America/Los_Angeles')
  a.setCoverage('codex', { from: date, transcriptFrom: date, to: '2026-12-31' })
  record(a, 'early', 1)
  record(b, 'late', 360 * 24)
  const left = a.result(), right = b.result()
  for (const merged of [mergeRaw(left, right), mergeRaw(right, left)]) {
    expect.soft(derive(merged, defaultPricing).growth.autonomy).toEqual({ early: 1, late: 1 })
    expect(merged.timeZone).toBe('UTC')
  }
})

test('the dial uses the project of the longest local stretch', () => {
  const b = builder()
  const event = { kind: 'prompt', source: 'codex', sessionKey: 'same' } as const
  b.add({ ...event, ts: start, project: 'apple' })
  b.add({ ...event, ts: start + 8 * 3600000, project: 'pear' })
  b.add({ ...event, ts: start + 9 * 3600000, project: 'pear' })
  expect(derive(b.result(), defaultPricing).longestSession.project).toBe('pear')
})

test.each(['pear', undefined])('the dial keeps the winning recording’s project across machines (%s)', project => {
  const a = builder(), b = builder()
  const event = { kind: 'prompt', source: 'codex', sessionKey: 'same', ts: start } as const
  a.add({ ...event, project: 'apple' })
  b.add({ ...event, project })
  b.add({ ...event, project, ts: start + 60000 })
  const left = a.result(), right = b.result()
  for (const raw of [mergeRaw(left, right), mergeRaw(right, left)])
    expect(derive(raw, defaultPricing).longestSession.project).toBe(project)
})

test('legacy cache sessions normalize before dedupe and keep distinct usage additive', () => {
  function cached(machine: string, input: number, dailyTotal: boolean, calls = 0) {
    const b = builder()
    const base = { source: 'claude-code', sessionKey: 'cache:2026-05-02', ts: Date.UTC(2026, 4, 2, 12), dailyTotal } as const
    b.add({ ...base, kind: 'assistant', model: 'm', tokens: { input, output: 0, cacheRead: 0, cacheWrite: 0 } })
    for (let i = 0; i < calls; i++) b.add({ ...base, kind: 'tool', tool: 'other' })
    b.setCoverage(base.source, { from: '2026-05-02', to: '2026-05-02' })
    return parseStatsFile({ ...createStatsFile(b.result(), 'test', [machine]), machine })
  }
  const old = cached('a', 45, false), current = cached('b', 45, true)
  for (const files of [[old, current], [current, old], [old]]) {
    const raw = mergeStatsFiles(files)
    expect.soft(raw.models.m).toMatchObject({ input: 45, messages: 0 })
    expect.soft(raw).toEqual(current.raw)
    expect.soft(derive(raw, defaultPricing).agentRuns).toBe(0)
  }
  const distinct = mergeStatsFiles([old, cached('c', 55, false, 2)])
  expect(distinct.days['2026-05-02']).toMatchObject({ assistant: 0, sessions: [], tools: 2, tokens: { input: 100 } })
  expect(distinct.warnings).toEqual([])
  expect(old.raw.models.m.messages).toBe(1)
})

test('synced histories retain a unique stretch project upgrade in either order', () => {
  const b = builder()
  const event = { source: 'claude-code', sessionKey: 's', project: 'pear' } as const
  b.add({ ...event, kind: 'prompt', ts: Date.UTC(2026, 5, 1, 9), project: 'apple' })
  for (const minute of [0, 15]) b.add({ ...event, kind: 'prompt', ts: Date.UTC(2026, 5, 1, 17, minute) })
  b.add({ ...event, kind: 'assistant', model: 'm', ts: Date.UTC(2026, 5, 1, 17, 16),
    tokens: { input: 42, output: 0, cacheRead: 0, cacheWrite: 0 } })
  const current = parseStatsFile({ ...createStatsFile(b.result(), 'test', ['b']), machine: 'b' })
  const legacy = structuredClone(current)
  delete legacy.raw.sessions.s.stretchProject
  const old = parseStatsFile({ ...legacy, machine: 'a', machines: ['a'] })
  const unknown = structuredClone(current)
  unknown.raw.sessions.s.stretchProject = null
  for (const richer of [current, unknown]) {
    for (const files of [[old, richer], [richer, old]]) {
      const raw = mergeStatsFiles(files)
      expect.soft(raw.days['2026-06-01'].prompts).toBe(3)
      expect.soft(raw.models.m).toMatchObject({ input: 42, messages: 1 })
      expect.soft(raw.warnings).toEqual([])
      expect.soft(derive(raw, defaultPricing).longestSession.project).toBe(richer.raw.sessions.s.stretchProject ?? undefined)
    }
  }
  expect(mergeStatsFiles([current, unknown]).overlap).toBe(true)
  expect(mergeStatsFiles([old, current, unknown]).days['2026-06-01'].prompts).toBe(9)
  const priced = structuredClone(current)
  priced.raw.models.m.cacheWrite1h = 0
  expect(mergeStatsFiles([old, current, priced])).toEqual(priced.raw)
})

test('a shorter recording cannot break a three-way dial tie in any order', () => {
  function trace(project: string, minutes: number[]) {
    const b = builder()
    for (const minute of minutes)
      b.add({ source: 'claude-code', sessionKey: 's', project, kind: 'prompt', ts: start + minute * 60000 })
    return parseStatsFile({ ...createStatsFile(b.result(), 'test', [project]), machine: project })
  }
  const a = trace('apple', [0, 15]), b = trace('pear', [0, 15]), c = trace('plum', [0, 1, 2])
  for (const files of [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) {
    const dial = derive(mergeStatsFiles(files), defaultPricing).longestSession
    expect.soft(dial, files.map(f => f.machine).join()).toMatchObject({ minutes: 15, prompts: 2, activity: [1, 1], project: 'apple' })
  }
})

test.each([
  { from: '2026-05-02', to: '2026-05-02' },
  { from: '2026-05-02', to: '2026-05-03', transcriptFrom: '2026-05-03' },
  { from: '2026-05-01', to: '2026-05-02', transcriptFrom: '2026-05-01', transcriptTo: '2026-05-01' },
])('legacy cache and a history prompt dedupe outside transcript coverage %j', coverage => {
  const date = '2026-05-02'
  function saved(dailyTotal: boolean) {
    const b = builder()
    const source = 'claude-code'
    b.setCoverage(source, coverage)
    b.add({ source, sessionKey: 's', kind: 'prompt', ts: Date.UTC(2026, 4, 2, 13), project: 'pear', historyOnly: true })
    b.add({ source, sessionKey: 'cache:' + date, kind: 'assistant', ts: Date.UTC(2026, 4, 2, 12), dailyTotal,
      model: 'm', tokens: { input: 45, output: 0, cacheRead: 0, cacheWrite: 0 } })
    return { raw: b.result(), machine: dailyTotal ? 'current' : 'legacy' }
  }
  const old = saved(false), current = saved(true)
  for (const files of [[old], [old, current], [current, old]]) {
    const raw = mergeStatsFiles(files)
    expect.soft(raw.days[date]).toMatchObject({ prompts: 1, assistant: 0, tokens: { input: 45 } })
    expect.soft(raw.models.m.messages).toBe(0)
    expect.soft(raw.warnings).toEqual([])
    expect.soft(raw.overlap).toBeFalsy()
  }
})

test('legacy cached tools alongside a real Claude session preserve unlinked messages', () => {
  const date = '2026-05-02'
  function saved(dailyTotal: boolean, cachedModel = false) {
    const b = builder()
    const base = { source: 'claude-code', sessionKey: 'cache:' + date, ts: Date.UTC(2026, 4, 2, 12), dailyTotal } as const
    b.add({ ...base, kind: 'tool', tool: 'other' })
    if (cachedModel) b.add({ ...base, kind: 'assistant', model: 'm', tokens })
    b.add({ source: 'claude-code', sessionKey: 'real', ts: Date.UTC(2026, 4, 2, 13),
      kind: 'assistant', model: cachedModel ? 'm2' : 'm', tokens: { input: 23, output: 0, cacheRead: 0, cacheWrite: 0 } })
    return parseStatsFile(createStatsFile(b.result(), 'test', ['a', 'b']))
  }
  const old = saved(false), current = saved(true)
  for (const files of [[old], [old, current], [current, old]]) {
    const raw = mergeStatsFiles(files)
    expect.soft(raw.models.m).toMatchObject({ messages: 1, input: 23 })
    expect.soft(raw.days[date]).toMatchObject({ assistant: 1, tools: 1, sessions: ['real'] })
    expect.soft(raw.overlap).toBeFalsy()
    expect.soft(raw.warnings).toEqual([expect.stringMatching(/legacy Claude cache/i)])
  }
  const resaved = createStatsFile(mergeStatsFiles([old]), 'test', ['a', 'b'])
  expect(mergeStatsFiles([resaved, current])).toEqual(resaved.raw)
  const mixed = mergeStatsFiles([saved(false, true)])
  expect.soft(mixed.models.m2.messages).toBe(1)
  expect(mixed.days[date].assistant).toBe(2)
})

test('synced out-of-order prompts keep the first project in source order', () => {
  const b = builder()
  const event = { source: 'claude-code', sessionKey: 's', project: 'pear' } as const
  for (const minute of [0, 15]) b.add({ ...event, kind: 'prompt', ts: Date.UTC(2026, 5, 1, 17, minute) })
  b.add({ ...event, kind: 'assistant', model: 'm', ts: Date.UTC(2026, 5, 1, 17, 16),
    tokens: { input: 42, output: 0, cacheRead: 0, cacheWrite: 0 } })
  b.add({ ...event, kind: 'prompt', ts: Date.UTC(2026, 5, 1, 9), project: 'apple' })
  const current = b.result(), old = structuredClone(current)
  old.sessions.s.project = 'pear'
  delete old.sessions.s.stretchProject
  expect.soft(current.sessions.s.project).toBe('pear')
  for (const raw of [mergeRaw(old, current), mergeRaw(current, old)]) {
    expect.soft(raw.days['2026-06-01'].prompts).toBe(3)
    expect.soft(raw.models.m).toMatchObject({ input: 42, messages: 1 })
    expect.soft(raw.warnings).toEqual([])
    expect.soft(derive(raw, defaultPricing).longestSession).toMatchObject({ project: 'pear', minutes: 16 })
  }
})

test('dial ties between distinct projects that collate equally use code-unit order', () => {
  const a = builder(), b = builder()
  const event = { source: 'claude-code', sessionKey: 's', kind: 'prompt' } as const
  const composed = 'caf\u00e9', decomposed = 'cafe\u0301'
  for (const minute of [0, 15, 480]) {
    const ts = Date.UTC(2026, 5, 1, 0, minute)
    if (minute < 480) a.add({ ...event, project: composed, ts })
    b.add({ ...event, project: decomposed, ts })
  }
  const left = a.result(), right = b.result()
  for (const raw of [mergeRaw(left, right), mergeRaw(right, left)]) {
    expect.soft(raw.sessions.s.stretchProject).toBeUndefined()
    expect.soft(derive(raw, defaultPricing).longestSession).toMatchObject({
      project: decomposed, minutes: 15, prompts: 2, activity: [1, 1],
    })
  }
})
