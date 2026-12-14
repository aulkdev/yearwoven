import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { parseYearbook } from '../../src/core/yearbook.js'
import { parseStatsFile } from '../../src/core/parse-stats.js'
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
  b.setCoverage('codex', { from: '2026-01-01', transcriptFrom: '2026-02-01', to: '2026-11-30' })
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
  for (const model of ['claude-opus-4', 'claude-sonnet', 'claude-haiku', 'claude-fable', 'gpt-5-sol', 'gpt-5-astra', 'gpt-5', 'o3', 'demo', 'olive'])
    b.add({ ...prompt, kind: 'assistant', model })
  const s = stats(b)
  expect(s.toolCategories).toEqual({ edit: 4, read: 1, search: 2, shell: 3, web: 3, agent: 2, other: 2 })
  expect(s.models.find(m => m.name === 'olive')?.family).toBe('other')
  expect(new Set(s.models.map(m => m.family)).size).toBe(9)
})

test('empty leap year has a complete daily series and no badges', () => {
  const s = stats(new StatsBuilder(2024, 'UTC'))
  expect(s.daily).toEqual(Array(366).fill(0))
  expect(s.badges).toEqual([])
  expect(JSON.stringify(s)).not.toContain('null')
})

test('compares continuous stretches and preserves session-wide prompt shares', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const min of [0, 10, 50])
    b.add({ ...prompt, ts: prompt.ts + min * 60000, project: 'single' })
  for (const min of [0, 30, 1440])
    b.add({ ...prompt, source: 'claude-code', sessionKey: 'other', project: 'multi', ts: prompt.ts + min * 60000 })
  const s = stats(b)
  expect(s.longestSession).toMatchObject({ minutes: 50, prompts: 3, project: 'single' })
  expect(s.longestSession.activity).toEqual([2, 0, 0, 1])
  expect(s.biggestDay).toEqual({ date: '2026-01-01', prompts: 5, activeMinutes: 45 })
  expect(s.bySource['claude-code']).toEqual({ sessions: 1, agentRuns: 0, prompts: 3, share: 0.5 })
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
    longestSession: { minutes: 10 }, biggestDay: { activeMinutes: 15 }, activeHours: 0.3,
    growth: { sessionMinutes: { early: 0, late: 0 } }, projects: [{ sessions: 1 }],
    tokens: { total: 100 }, toolCalls: 2, models: [{ name: 'demo' }], cost: { usd: 0.01 },
  })
})

test('two parallel hour-long sessions occupy four distinct quarters once', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const sessionKey of ['a', 'b'])
    for (const min of [0, 20, 40, 60])
      b.add({ ...prompt, sessionKey, ts: prompt.ts + min * 60000 })
  expect(b.result().days['2026-01-01'].minutes).toBe(120)
  expect(stats(b)).toMatchObject({
    activeHours: 1, biggestDay: { date: '2026-01-01', prompts: 8, activeMinutes: 60 },
  })
})

test('human session includes earlier tools and late assistants on their own local days', () => {
  const b = new StatsBuilder(2026, 'Asia/Kathmandu')
  for (const [kind, min] of [['tool', 0], ['prompt', 15], ['assistant', 30]] as const)
    b.add({ ...prompt, kind, ts: Date.UTC(2026, 0, 1, 18, min) })
  expect(b.result().days['2026-01-01'].slots).toBe('8' + '0'.repeat(23))
  expect(stats(b)).toMatchObject({ activeHours: 0.8, biggestDay: { date: '2026-01-02', activeMinutes: 30 } })
})

test('commit-only projects have no peak and unknown is not a collected family', () => {
  const b = new StatsBuilder(2026, 'UTC')
  b.add({ ...prompt, kind: 'commit', project: 'demo', commit: { key: 'c', added: 1, deleted: 0 } })
  for (const model of ['claude-opus', 'claude-haiku', 'gpt-5', 'unknown'])
    b.add({ ...prompt, kind: 'assistant', model })
  expect(stats(b).badges.map(x => x.id)).not.toContain('modelCollector')
  expect(stats(b).projects[0].peakHour).toBeNull()
})

test('two full days of parallel activity on the same local date cap at 24 hours', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const sessionKey of ['a', 'b']) {
    for (let quarter = 0; quarter < 96; quarter++)
      b.add({ ...prompt, sessionKey, ts: prompt.ts + quarter * 900000 })
  }
  expect(b.result().days['2026-01-01'].slots).toBe('f'.repeat(24))
  expect(stats(b)).toMatchObject({ activeHours: 24, biggestDay: { prompts: 192, activeMinutes: 1440 } })
})

test('short and sparsely observed histories never compare overlapping growth windows', () => {
  for (const end of ['2026-02-15', '2026-12-31']) {
    const b = new StatsBuilder(2026, 'UTC')
    b.setCoverage('codex', { from: '2026-01-01', transcriptFrom: '2026-01-01', to: end })
    b.add(prompt)
    b.add({ ...prompt, kind: 'tool', ts: prompt.ts + 240000 })
    expect(stats(b).growth.sessionMinutes).toEqual({ early: 0, late: 0 })
  }
})

test('the dial uses local session start and deduplicated prompts in elapsed quarter-hours', () => {
  const b = new StatsBuilder(2026, 'Asia/Kathmandu')
  const first = Date.UTC(2026, 0, 1, 18, 12, 42)
  for (const min of [45, 16, 16, 15, 2, 0])
    b.add({ ...prompt, ts: first + min * 60000, kind: min ? 'prompt' : 'tool', messageKey: String(min) })
  const trace = { start: '2026-01-01T23:57', activity: [1, 2, 0, 1] }
  expect(b.result().sessions.s).toMatchObject(trace)
  expect(stats(b).longestSession).toMatchObject({ minutes: 45, prompts: 4, ...trace })
  b.add({ ...prompt, ts: first + 384 * 900000 })
  const longest = stats(b).longestSession
  expect(longest.activity).toEqual(trace.activity)
  expect(longest.activity!.reduce((sum, n) => sum + n)).toBe(4)
  expect(longest.prompts).toBe(4)
})

test('stats and yearbooks accept legacy sessions and reject unsafe clocks or slot counts', () => {
  const b = new StatsBuilder(2026, 'UTC')
  b.add(prompt)
  const raw = b.result()
  const file = { kind: 'yearwoven.stats', schemaVersion: 1, machine: 'test', tool: 'test', generatedAt: '', raw }
  const book = JSON.parse(readFileSync('fixtures/yearbook.synthetic.json', 'utf8'))
  for (const extra of [{}, { start: '2026-01-02T03:04', activity: [0, 2] }]) {
    const s = { ...raw.sessions.s }
    delete s.start
    delete s.activity
    raw.sessions.s = { ...s, ...extra }
    book.stats.longestSession = { minutes: 10, prompts: 1, ...extra }
    expect(parseStatsFile(file).raw.sessions.s).toEqual(raw.sessions.s)
    expect(parseYearbook(book).stats.longestSession).toEqual(book.stats.longestSession)
  }
  for (const extra of [{ start: '2026-02-29T04:30' }, { start: '2026-01-01T24:00' }, { start: 'project' },
    { elapsedMinutes: -1 }, { elapsedMinutes: 'private' }, { activity: 'private' }, { activity: [1, -1] }, { activity: [0.5] }, { activity: Array(673).fill(0) }]) {
    const session = { ...raw.sessions.s, ...extra }
    book.stats.longestSession = session
    expect.soft(() => parseStatsFile({ ...file, raw: { ...raw, sessions: { s: session } } })).toThrow(/Incomplete/)
    expect.soft(() => parseYearbook(book)).toThrow(/yearbook/)
  }
})

test('compares full transcript spans to local first-to-last history prompt spans', () => {
  const b = new StatsBuilder(2026, 'Asia/Kathmandu')
  // Enough independent occupied quarters for the elapsed spans below.
  for (let i = 0; i < 8; i++) b.add({ ...prompt, sessionKey: 'short' + i, ts: prompt.ts + (i + 10) * 900000 })
  const history = { ...prompt, historyOnly: true, source: 'claude-code', project: 'iris' } as const
  for (const min of [61, 0]) b.add({ ...history, ts: prompt.ts + min * 60000 })
  const transcript = { ...prompt, sessionKey: 'other', project: 'lily' }
  b.add(transcript)
  b.add({ ...transcript, kind: 'assistant', ts: prompt.ts + 30 * 60000 })
  expect(stats(b).longestSession).toMatchObject({
    minutes: 61, prompts: 2, project: 'iris', lowerBound: true, start: '2026-01-01T05:45', activity: [1, 0, 0, 0, 1],
  })
  b.add({ ...transcript, kind: 'assistant', ts: prompt.ts + 120 * 60000 })
  expect(stats(b).longestSession).toMatchObject({ minutes: 120, project: 'lily' })
  expect(stats(b).longestSession.lowerBound).toBeFalsy()
})

test('rejects retired sources, malformed daily weights and non-boolean estimate markers', () => {
  const b = new StatsBuilder(2026, 'UTC')
  b.add(prompt)
  const raw = b.result()
  const file = { kind: 'yearwoven.stats', schemaVersion: 1, machine: 'test', tool: 'test', generatedAt: '', raw }
  const book = JSON.parse(readFileSync('fixtures/yearbook.synthetic.json', 'utf8'))
  for (const source of ['claude-web', 'chatgpt']) {
    expect.soft(() => parseYearbook({ ...book, meta: { ...book.meta, sources: [source] } })).toThrow()
    expect.soft(() => parseStatsFile({ ...file, raw: { ...raw, sessions: { s: { ...raw.sessions.s, source } } } })).toThrow()
    const invalid = structuredClone(book)
    invalid.stats.bySource[source] = invalid.stats.bySource.codex
    expect.soft(() => parseYearbook(invalid)).toThrow()
    delete invalid.stats.bySource[source]
    invalid.stats.cost.bySource[source] = 1
    expect.soft(() => parseYearbook(invalid)).toThrow()
  }
  for (const stretchPrompts of [-1, 2, 'private'])
    expect.soft(() => parseStatsFile({ ...file, raw: { ...raw, sessions: { s: { ...raw.sessions.s, stretchPrompts } } } })).toThrow()
  const day = raw.days['2026-01-01']
  for (const extra of [{ promptsByProject: { a: -1 } }, { unlinkedByModel: { b: { input: 'x' } } }])
    expect.soft(() => parseStatsFile({ ...file, raw: { ...raw, days: { '2026-01-01': { ...day, ...extra } } } })).toThrow()
  book.stats.projects[0].costEstimated = 'yes'
  expect.soft(() => parseYearbook(book)).toThrow()
  book.stats.projects[0].costEstimated = true
  book.stats.longestSession.lowerBound = 1
  expect.soft(() => parseYearbook(book)).toThrow()
  book.stats.longestSession.lowerBound = true
  expect(parseYearbook(book).stats.longestSession.lowerBound).toBe(true)
})

test.each([true, false])('a 20-day break starts a new stretch (historyOnly=%s)', historyOnly => {
  const b = new StatsBuilder(2026, 'UTC')
  const later = prompt.ts + 20 * 86400000
  b.add({ ...prompt, historyOnly, ts: later })
  b.add({ ...prompt, historyOnly })
  expect.soft(stats(b).longestSession).toMatchObject({ minutes: 0, prompts: 1, activity: [1] })
  b.add({ ...prompt, historyOnly, ts: later + 1800000 })
  const s = stats(b)
  expect(s).toMatchObject({ sessions: 1, prompts: 3, longestSession: {
    minutes: 30, prompts: 2, start: '2026-01-21T00:00', activity: [1, 0, 1],
  } })
  expect(!!s.longestSession.lowerBound).toBe(historyOnly)
})

test('all transcript events bridge a ten-hour stretch, including six-hour gaps exactly', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (let i = 0; i < 40; i++) b.add({ ...prompt, sessionKey: 'short' + i, ts: prompt.ts + i * 900000 })
  for (const [kind, hour] of [['assistant', 10], ['prompt', 4], ['tool', 0], ['prompt', 17]] as const)
    b.add({ ...prompt, kind, ts: prompt.ts + hour * 3600000 })
  const { longestSession } = stats(b)
  expect(longestSession).toMatchObject({ minutes: 600, prompts: 1, start: '2026-01-01T00:00' })
  expect(longestSession.activity?.[16]).toBe(1)
  expect(longestSession.activity).toHaveLength(41)
})

test.each([true, false])('legacy gaps cannot outrank a measured stretch (dial=%s)', dial => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const minute of [0, 421]) b.add({ ...prompt, ts: prompt.ts + minute * 60000 })
  for (const minute of [0, 15]) b.add({ ...prompt, sessionKey: 'short', ts: prompt.ts + minute * 60000 })
  const raw = b.result()
  const old = raw.sessions.s
  delete old.stretchPrompts
  if (dial) {
    old.elapsedMinutes = 421
    old.activity = [1, ...Array(27).fill(0), 1]
  } else {
    delete old.start
    delete old.activity
    delete old.elapsedMinutes
  }
  expect(derive(raw, { asOf: '', models: [] }).longestSession.minutes).toBe(15)
})

test('legacy spans retain six-hour ties and fully active longer sessions', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (let i = 0; i <= 28; i++) b.add({ ...prompt, ts: prompt.ts + i * 900000 })
  const raw = b.result()
  delete raw.sessions.s.stretchPrompts
  expect(derive(raw, { asOf: '', models: [] }).longestSession.minutes).toBe(420)
  raw.sessions.s.elapsedMinutes = 360
  raw.sessions.s.minutes = 0
  expect(derive(raw, { asOf: '', models: [] }).longestSession.minutes).toBe(360)
})

test('a legacy span with a short break and under six hours excluded keeps its length', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (let minute = 0; minute <= 420; minute += 15)
    if (minute < 180 || minute > 225) b.add({ ...prompt, ts: prompt.ts + minute * 60000 })
  const raw = b.result()
  delete raw.sessions.s.stretchPrompts
  expect(raw.sessions.s.minutes).toBeLessThan(420)
  // The stretch survives; the year's 25 occupied quarters still cap it.
  expect(derive(raw, { asOf: '', models: [] }).longestSession.minutes).toBe(375)
})

test('a sparse stretch cannot exceed the year’s occupied quarters', () => {
  const b = new StatsBuilder(2026, 'UTC')
  b.add(prompt)
  b.add({ ...prompt, ts: prompt.ts + 5 * 3600000 })
  expect(stats(b)).toMatchObject({ activeHours: .5, longestSession: { minutes: 30, prompts: 2 } })
})

test('keeps seven days of stitches and counts later prompts in the same stretch', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (let i = 0; i < 700; i++) b.add({ ...prompt, ts: prompt.ts + i * 900000 })
  const { longestSession } = stats(b)
  expect(longestSession.activity).toEqual(Array(672).fill(1))
  expect(longestSession.prompts).toBe(700)
})

test('ten hours of continuous activity survive a later, shorter stretch', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (let i = 0; i <= 40; i++) b.add({ ...prompt, ts: prompt.ts + i * 900000 })
  for (const hour of [18, 18.5]) b.add({ ...prompt, ts: prompt.ts + hour * 3600000 })
  expect(b.result().sessions.s.minutes).toBe(630)
  expect(stats(b).longestSession).toMatchObject({ minutes: 600, prompts: 41, activity: Array(41).fill(1) })
})

test('counts a session once across project changes while keeping prompts local', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const project of ['first', 'second']) b.add({ ...prompt, project })
  const s = stats(b)
  expect(s.projects.reduce((sum, p) => sum + p.sessions, 0)).toBe(s.sessions)
  expect(s.projects).toMatchObject([
    { label: 'first', sessions: 1, cliSessions: 1, prompts: 1 },
    { label: 'second', sessions: 0, cliSessions: 0, prompts: 1 },
  ])
})
