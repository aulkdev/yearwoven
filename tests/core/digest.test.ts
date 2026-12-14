import { readFileSync } from 'node:fs'
import type { Yearbook } from '../../src/core/yearbook.js'
import { expect, test } from 'vitest'
import { buildDigest, DIGEST_LIMIT } from '../../src/core/digest.js'
import { merge } from '../../src/core/merge.js'
import { phraseKeys } from '../../src/core/phrases.js'
import type { ActivityEvent } from '../../src/core/types.js'

function prompt(text: string, month = 1): ActivityEvent {
  return { kind: 'prompt', source: 'codex', sessionKey: 'private-id', ts: new Date(2026, month - 1, 15).getTime(), text, project: 'demo' }
}
async function* events(...values: ActivityEvent[]) { yield* values }

test('no planted secrets in either sample collection, even across the cutoff', async () => {
  const planted = ['test@example.com', 'sk-abc', 'ghp_abc', '/home/' + 'person/x', 'eyJabc.def.xyz', '192.0.2.1', '415-555-0101']
  const result = await buildDigest(events(prompt('Audit ' + planted.join(' ')), prompt('Check Example Person and test-user'),
    prompt('x'.repeat(10) + ' abc'.repeat(26) + ' sk-long-secret'), prompt('short'),
    prompt('Review the design\nsecond line'), prompt('Review the design'), { ...prompt('private reply'), kind: 'assistant' }),
  7, { redact: ['Example Person', 'test-user'] })
  const json = JSON.stringify(result)
  for (const value of [...planted, 'private', 'sk-', 'Example Person', 'test-user', 'second line', 'short']) expect(json).not.toContain(value)
  expect(result.samples).toHaveLength(4)
  expect(result.projects[0].label).toBe('demo')
  expect(result.samples.find(s => s.text.startsWith('Audit'))?.text).toContain('«redacted»')
})

test('50k prompts fit the CLI budget and preserve monthly proportions', async () => {
  async function* many() {
    yield prompt('A rare December activity', 12)
    for (let i = 0; i < 50000; i++) yield prompt('Review item ' + i + '🪡'.repeat(120), i % 4 ? 1 : 2)
  }
  const digest = await buildDigest(many(), 3)
  expect(DIGEST_LIMIT).toBe(200_000)
  expect(Buffer.byteLength(JSON.stringify(digest)) + 1).toBeLessThanOrEqual(DIGEST_LIMIT)
  expect(digest.projects[0].samples).toHaveLength(8)
  expect(digest.samples.every(s => Array.from(s.text).length <= 120 && !/\p{Surrogate}/u.test(s.text))).toBe(true)
  expect(digest.samples.filter(s => s.month === 12)).toHaveLength(1)
  expect(digest.samples.filter(s => s.month === 1).length / digest.samples.length).toBeCloseTo(.75, 1)
}, 30_000)

test('repeatable sampling, digest merge within the CLI limit', async () => {
  const build = (month: number) => buildDigest(events(...Array.from({ length: 600 }, (_, i) =>
    prompt('Review the design ' + month + ' ' + i, month))), 77)
  const a = await build(1), b = await build(2)
  expect(a).toEqual(await build(1))
  const result = merge([a, b])
  expect(result).toEqual(merge([b, a]))
  expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(200_000)
  expect(new Set(result.samples.map(s => s.month))).toEqual(new Set([1, 2]))
  expect(result.projects[0].samples).toHaveLength(8)
  expect(() => merge([a, { ...b, year: 2025 }])).toThrow(/year/i)
})

test('statKeys lists every viewer placeholder', async () => {
  const result = await buildDigest(events(prompt('Review the design')), 3)
  expect(result.statKeys.sort()).toEqual(['prompts', 'sessions', 'activeDays', 'longestStreak.days', 'longestStreak',
    'biggestDay.prompts', 'biggestDay', 'commits', 'commits.count', 'tokens.total', 'interrupts', 'tools',
    'toolCalls', 'activeHours', 'longestSession.minutes', ...phraseKeys.flatMap(k => [k, 'phrases.' + k])].sort())
})

test('deduplication keeps a rare month when an earlier month has another choice', async () => {
  const shared = 'Repeat the review'
  const result = await buildDigest(events(prompt(shared), prompt('Check the layout'), prompt(shared, 12)), 5)
  expect(result.samples.map(s => s.month).sort()).toEqual([1, 12])
  expect(new Set(result.samples.map(s => s.text)).size).toBe(2)
})

test('arrival order does not change pools or duplicate attribution', async () => {
  const shared = prompt('Review the settings')
  const rows: ActivityEvent[] = [
    shared, { ...shared, source: 'claude-code', project: 'z' }, { ...shared, source: 'claude-code', project: 'a' },
    ...Array.from({ length: 20 }, (_, i) => prompt('Review the design ' + i)),
  ]
  const result = await buildDigest(events(...rows), 7)
  expect(result.samples.find(s => s.text === shared.text)).toMatchObject({ source: 'claude-code', project: 'a' })
  expect(result).toEqual(await buildDigest(events(...rows.reverse()), 7))
})

test('apply can join original project labels and identity matches are omitted', async () => {
  const rows = ['example.com', 'developer', 'DEV-tools', 'ｄｅｖ'].map((project, i) =>
    ({ ...prompt('Review the design ' + i), project }))
  const result = await buildDigest(events(...rows), 7, { redact: ['dev'] })
  for (const digest of [result, merge([result])]) {
    expect(digest.projects.map(p => p.label).sort()).toEqual(['developer'])
    expect(digest.samples.filter(s => s.project).map(s => s.project).sort()).toEqual(['developer'])
    expect(digest.samples).toHaveLength(4)
  }
})

test('both excerpt limits count Unicode code points', async () => {
  const result = await buildDigest(events(...[11, 12, 121].map(n => prompt('🪡'.repeat(n)))), 7)
  expect(result.samples.map(s => [...s.text].length).sort((a, b) => a - b)).toEqual([12, 120])
})

test('available contains only nonzero canonical keys, including unsampled events, and merges by union', async () => {
  const a = await buildDigest(events({ ...prompt('Thanks'), phraseHits: { thanks: 1 } }), 7)
  const b = await buildDigest(events({ ...prompt(''), kind: 'tool', tool: 'Read' }), 7)
  expect(a.available.sort()).toEqual(['activeDays', 'biggestDay.prompts', 'longestStreak.days', 'prompts', 'sessions', 'thanks'])
  expect(b.available).not.toContain('toolCalls')
  expect(merge([a, b]).available.sort()).toEqual([...new Set([...a.available, ...b.available])].sort())
  expect((await buildDigest(events(), 7)).available).toEqual([])
})

test('digest budgets for merged stats while sampling only supplied prompts', async () => {
  const book: Yearbook = JSON.parse(readFileSync('fixtures/yearbook.synthetic.json', 'utf8'))
  const stream = Array.from({ length: 600 }, (_, i) => ({
    ...prompt('Review the design ' + i), source: 'claude-code' as const, project: undefined,
  }))
  const digest = await buildDigest(events(...stream), 7, { year: 2026, stats: book.stats })
  expect(digest.available).toContain('tokens.total')
  expect(digest.samples.every(s => s.source === 'claude-code')).toBe(true)
  expect(digest.samples.length).toBeGreaterThan(100)
  expect(Buffer.byteLength(JSON.stringify(digest)) + 1).toBeLessThanOrEqual(200_000)
})

test('omit scrubbed project labels in both collections including merged digests', async () => {
  const project = 'ops@example.com'
  const text = 'Plan a workshop together'
  const digest = await buildDigest(events({ ...prompt(text), project }), 7)
  const merged = merge([{ ...digest, samples: [{ ...digest.samples[0], project }], projects: [{ label: project, samples: [text] }] }])
  for (const result of [digest, merged]) {
    expect.soft(JSON.stringify(result)).not.toContain(project)
    expect(result.samples[0].text).toBe(text)
  }
})

test('merged toolCalls require 30 shared transcript days across sources', async () => {
  const digest = (source: ActivityEvent['source'], from: string, to: string) =>
    buildDigest(events({ ...prompt(''), source, kind: 'tool' }), 7,
      { coverage: { [source]: { from, transcriptFrom: from, to } } })
  const first = await digest('codex', '2026-01-01', '2026-02-28')
  const last = await digest('claude-code', '2026-06-01', '2026-07-31')
  expect(first.available).toContain('toolCalls')
  expect(last.available).toContain('toolCalls')
  const merged = merge([first, last])
  expect.soft(merged.available).not.toContain('toolCalls')
  const extension = await digest('codex', '2026-06-01', '2026-07-31')
  expect(merge([merged, extension]).available).toContain('toolCalls')
})

test('short ranges combine within a source before testing transcript availability', async () => {
  const part = (from: string, to: string) => buildDigest(events({ ...prompt(''), kind: 'tool' }), 7,
    { coverage: { codex: { from, transcriptFrom: from, to } } })
  const a = await part('2026-01-01', '2026-01-15')
  const b = await part('2026-01-16', '2026-01-30')
  expect(a.available).not.toContain('toolCalls')
  expect(merge([a, b]).available).toContain('toolCalls')
})

test('digest merges limit transcript metadata to dates, sources and stat keys', async () => {
  const part = await buildDigest(events({ ...prompt(''), kind: 'tool' }), 7,
    { coverage: { codex: { from: '2026-01-01', transcriptFrom: '2026-01-01', to: '2026-03-01' } } })
  const legacy = { ...part, transcripts: undefined }
  expect(merge([legacy, part]).available).not.toContain('toolCalls')
  const altered = { ...part, transcripts: {
    ranges: { ...part.transcripts!.ranges, private: ['private'], 'claude-code': ['private', 'private'] as [string, string] },
    nonzero: ['private', 'toolCalls'],
  } }
  const combined = merge([altered, part])
  expect(combined.available).toContain('toolCalls')
  expect(JSON.stringify(combined)).not.toContain('private')
})

test('era guidance distinguishes prompt months from exact transcript coverage without samples', async () => {
  const date = '2026-03-01'
  const digest = await buildDigest(events({ kind: 'assistant', source: 'claude-code', sessionKey: 's',
    ts: Date.parse(date + 'T12:00:00') }), 7,
    { coverage: { 'claude-code': { from: date, to: date, transcriptFrom: date } } })
  expect(digest.samples).toEqual([])
  expect(digest.transcripts?.ranges['claude-code']).toEqual([date, date])
  const guidance = readFileSync('ENRICHMENT.md', 'utf8').split('\n').find(line => line.includes('chronological `eras`'))
  expect(guidance).toMatch(/prompt samples.*month.*transcript dates.*coverage.*month boundaries/i)
})
