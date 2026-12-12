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
  'cli', 7, { redact: ['Example Person', 'test-user'] })
  const json = JSON.stringify(result)
  for (const value of [...planted, 'private', 'sk-', 'Example Person', 'test-user', 'second line', 'short']) expect(json).not.toContain(value)
  expect(result.samples).toHaveLength(4)
  expect(result.projects[0].label).toBe('demo')
  expect(result.samples.find(s => s.text.startsWith('Audit'))?.text).toContain('«redacted»')
})

test.each(['web', 'cli'] as const)('50k prompts fit %s and preserve monthly proportions', async profile => {
  async function* many() {
    yield prompt('A rare December activity', 12)
    for (let i = 0; i < 50000; i++) yield prompt('Review item ' + i + '🪡'.repeat(120), i % 4 ? 1 : 2)
  }
  const digest = await buildDigest(many(), profile, 3)
  expect(Buffer.byteLength(JSON.stringify(digest))).toBeLessThanOrEqual(DIGEST_LIMIT[profile])
  expect(digest.projects[0].samples).toHaveLength(8)
  expect(digest.samples.every(s => Array.from(s.text).length <= 120 && !/\p{Surrogate}/u.test(s.text))).toBe(true)
  expect(digest.samples.filter(s => s.month === 12)).toHaveLength(1)
  expect(digest.samples.filter(s => s.month === 1).length / digest.samples.length).toBeCloseTo(.75, 1)
})

test('repeatable sampling, digest merge and smaller profile limit', async () => {
  const build = (month: number) => buildDigest(events(...Array.from({ length: 600 }, (_, i) =>
    prompt('Review the design ' + month + ' ' + i, month))), 'web', 77)
  const a = await build(1), b = await build(2)
  expect(a).toEqual(await build(1))
  const result = merge([a, b])
  expect(result).toEqual(merge([b, a]))
  expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(30000)
  expect(new Set(result.samples.map(s => s.month))).toEqual(new Set([1, 2]))
  expect(result.projects[0].samples).toHaveLength(8)
  expect(() => merge([a, { ...b, year: 2025 }])).toThrow(/year/i)
})

test('statKeys lists every viewer placeholder', async () => {
  const result = await buildDigest(events(prompt('Review the design')), 'cli', 3)
  expect(result.statKeys.sort()).toEqual(['prompts', 'sessions', 'activeDays', 'longestStreak.days', 'longestStreak',
    'biggestDay.prompts', 'biggestDay', 'commits', 'commits.count', 'tokens.total', 'interrupts', 'tools',
    'toolCalls', 'activeHours', 'longestSession.minutes', ...phraseKeys.flatMap(k => [k, 'phrases.' + k])].sort())
})

test('deduplication keeps a rare month when an earlier month has another choice', async () => {
  const shared = 'Repeat the review'
  const result = await buildDigest(events(prompt(shared), prompt('Check the layout'), prompt(shared, 12)), 'web', 5)
  expect(result.samples.map(s => s.month).sort()).toEqual([1, 12])
  expect(new Set(result.samples.map(s => s.text)).size).toBe(2)
})

test('arrival order does not change pools or duplicate attribution', async () => {
  const shared = prompt('Review the settings')
  const rows: ActivityEvent[] = [
    shared, { ...shared, source: 'claude-code', project: 'z' }, { ...shared, source: 'claude-code', project: 'a' },
    ...Array.from({ length: 20 }, (_, i) => prompt('Review the design ' + i)),
  ]
  const result = await buildDigest(events(...rows), 'web', 7)
  expect(result.samples.find(s => s.text === shared.text)).toMatchObject({ source: 'claude-code', project: 'a' })
  expect(result).toEqual(await buildDigest(events(...rows.reverse()), 'web', 7))
})

test('apply can join original project labels and identity matches are omitted', async () => {
  const rows = ['example.com', 'developer', 'DEV-tools', 'ｄｅｖ'].map((project, i) =>
    ({ ...prompt('Review the design ' + i), project }))
  const result = await buildDigest(events(...rows), 'web', 7, { redact: ['dev'] })
  for (const digest of [result, merge([result])]) {
    expect(digest.projects.map(p => p.label).sort()).toEqual(['developer'])
    expect(digest.samples.filter(s => s.project).map(s => s.project).sort()).toEqual(['developer'])
    expect(digest.samples).toHaveLength(4)
  }
})

test('both excerpt limits count Unicode code points', async () => {
  const result = await buildDigest(events(...[11, 12, 121].map(n => prompt('🪡'.repeat(n)))), 'web', 7)
  expect(result.samples.map(s => [...s.text].length).sort((a, b) => a - b)).toEqual([12, 120])
})

test('available contains only nonzero canonical keys, including unsampled events, and merges by union', async () => {
  const a = await buildDigest(events({ ...prompt('Thanks'), phraseHits: { thanks: 1 } }), 'web', 7)
  const b = await buildDigest(events({ ...prompt(''), kind: 'tool', tool: 'Read' }), 'cli', 7)
  expect(a.available.sort()).toEqual(['activeDays', 'biggestDay.prompts', 'longestStreak.days', 'prompts', 'sessions', 'thanks'])
  expect(b.available).not.toContain('toolCalls')
  expect(merge([a, b]).available.sort()).toEqual([...new Set([...a.available, ...b.available])].sort())
  expect((await buildDigest(events(), 'cli', 7)).available).toEqual([])
})

test('web digest budgets for merged stats while sampling only supplied prompts', async () => {
  const book: Yearbook = JSON.parse(readFileSync('fixtures/yearbook.synthetic.json', 'utf8'))
  const stream = Array.from({ length: 600 }, (_, i) => ({
    ...prompt('Review the design ' + i), source: 'claude-code' as const, project: undefined,
  }))
  const digest = await buildDigest(events(...stream), 'web', 7, { year: 2026, stats: book.stats })
  expect(digest.available).toContain('tokens.total')
  expect(digest.samples.every(s => s.source === 'claude-code')).toBe(true)
  expect(digest.samples.length).toBeGreaterThan(100)
  expect(Buffer.byteLength(JSON.stringify(digest)) + 1).toBeLessThanOrEqual(30_000)
})

test('omit scrubbed project labels in both collections including merged digests', async () => {
  const project = 'ops@example.com'
  const text = 'Plan a workshop together'
  const digest = await buildDigest(events({ ...prompt(text), project }), 'cli', 7)
  const merged = merge([{ ...digest, samples: [{ ...digest.samples[0], project }], projects: [{ label: project, samples: [text] }] }])
  for (const result of [digest, merged]) {
    expect.soft(JSON.stringify(result)).not.toContain(project)
    expect(result.samples[0].text).toBe(text)
  }
})
