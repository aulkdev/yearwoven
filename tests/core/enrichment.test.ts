import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { copy, fallbackTitle, number } from '../../src/core/copy.js'
import { applyEnrichment, parseEnrichment } from '../../src/core/enrichment.js'
import { statKeys } from '../../src/core/stat-values.js'
import { buildViewModel } from '../../src/core/viewmodel.js'
import type { Yearbook } from '../../src/core/yearbook.js'

const fixture = (): Yearbook => JSON.parse(readFileSync('fixtures/yearbook.planted.json', 'utf8'))
const base = { schemaVersion: 1, topics: [], eras: [], rapidFire: [] }
const pair = (text: string) => ({ public: text, reveal: text })
const parse = (fields: object) => parseEnrichment(JSON.stringify({ ...base, ...fields }), 2026)

test('parses fenced json with prose around it and stops after the first object', () => {
  const data = { ...base, growth: pair('Keep "going" {prompts}') }
  const raw = 'Here you go\n```json\n' + JSON.stringify({ ...data, unknown: '} ["' }) + '\n```\nThen {}'
  expect(parseEnrichment(raw)).toEqual({ value: data, dropped: [] })
})

test('rejects invalid envelopes, deep objects and oversized UTF-8 input without quoting it', () => {
  for (const raw of ['nothing', JSON.stringify([base]), '{"private":}', '{"schemaVersion":2}', '{']) {
    expect(() => parseEnrichment(raw)).toThrow(/enrichment/i)
  }
  expect(() => parse({ unknown: JSON.parse('['.repeat(40) + ']'.repeat(40)) })).toThrow(/depth/i)
  expect(() => parse({ unknown: '✨'.repeat(90000) })).toThrow(/256/)
})

test('drops a rapidFire line with digits outside placeholders, keeps the rest', () => {
  const fact = (text: string, stat = 'prompts') => ({ stat, line: pair(text) })
  const good = fact('Sent {prompts} prompts')
  const { value, dropped } = parse({
    rapidFire: [fact('Made 42 {prompts}'), good, fact('{oops}'), fact('{oops}', 'oops'), fact('{sessions}'), fact('No stat')],
    growth: pair('Up ３'), bigOne: pair('{prompts}}'),
  })
  expect(value.rapidFire).toEqual([good])
  expect(value.growth).toBeUndefined()
  expect(value.bigOne).toBeUndefined()
  expect(dropped).toContainEqual({ path: 'rapidFire[0].line.public', reason: expect.stringMatching(/digit/i) })
  expect(dropped).toContainEqual({ path: 'rapidFire[2].line.public', reason: expect.stringMatching(/unknown/i) })
  expect(dropped).toContainEqual({ path: 'rapidFire[3].stat', reason: expect.stringMatching(/unknown/i) })
})

test('rejects malformed entries and overlong fields, scrubs Reveal, discards supplied counts', () => {
  const topic = { category: 'Arts', label: '  Paint\u202e\u0000\n  pots\u2067', match: ['ab', null, ...Array(14).fill('paint')], count: 555 }
  const { value, dropped } = parse({
    topics: [null, topic, { ...topic, label: 'x'.repeat(49) }], eras: {}, rapidFire: [false],
    title: { text: 'x'.repeat(41), why: pair('why') }, growth: pair('x'.repeat(141)),
  })
  expect(value.topics).toHaveLength(1)
  expect(value.topics[0].match.length).toBeLessThanOrEqual(12)
  expect(value.topics[0].match.every(k => k === 'paint')).toBe(true)
  expect(value.topics[0].label).toBe('Paint pots')
  expect(value.topics[0].count).toBeUndefined()
  expect(value.title).toBeUndefined()
  expect(value.growth).toBeUndefined()
  expect(dropped.map(d => d.path)).toEqual(expect.arrayContaining(['topics[0]', 'topics[1].match[0]', 'eras', 'rapidFire[0]']))
})

test('only accepts one emoji grapheme', () => {
  for (const emoji of ['🧑🏽‍💻', '✨', '🇮🇸', 'abc', '✨✨', '7', '🔥\u202e']) {
    const { value } = parse({ title: { text: 'Explorer', emoji, why: pair('Curious') } })
    expect(value.title?.emoji).toBe(['🧑🏽‍💻', '✨', '🇮🇸'].includes(emoji) ? emoji : undefined)
  }
})

test('drops eras outside the year, impossible calendar dates and inclusive overlap', () => {
  const era = (from: string, to: string) => ({ from, to, label: pair('Season') })
  const good = era('2026-01-01', '2026-02-28')
  const { value, dropped } = parse({ eras: [
    era('2025-01-01', '2025-12-31'), good, era(good.to, '2026-03-31'), era('2026-02-29', '2026-03-01'),
  ] })
  expect(value.eras).toEqual([good])
  expect(dropped).toHaveLength(3)
})

test('public guard replaces planted labels, identity, email and sensitive categories before rendering', () => {
  const y = fixture()
  const project = y.stats.projects[0].label = 'ZinniaVault'
  const email = 'planted@example.com'
  const { value, dropped } = parse({
    title: { text: project, why: { public: email, reveal: project } },
    topics: [project, 'Health', 'BANK', 'Dating', 'Music'].map(category => ({ category, label: 'Oboe', match: ['reeds'] })),
    growth: pair('HiddenName'), bigOne: pair('More reeds'),
    rapidFire: [{ stat: 'prompts', line: pair('Sent {prompts} prompts') }],
  })
  y.enrichment = applyEnrichment(y.stats, value, { projectLabels: [], extraTerms: ['HiddenName'] }, dropped)
  expect(y.enrichment?.topics.map(t => t.category)).toEqual([copy.category, 'Personal', 'Personal', 'Personal', 'Music'])
  expect(y.enrichment?.title?.text).toBe(fallbackTitle(y.stats))
  expect(y.enrichment?.title?.why).toEqual({ public: copy.why(y.stats), reveal: project })
  expect(dropped.map(d => d.path)).toEqual(expect.arrayContaining(['title.text', 'title.why.public', 'growth.public', 'bigOne.public']))
  const vm = buildViewModel(y, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
  expect(JSON.stringify(vm)).not.toMatch(/ZinniaVault|planted@example.com|HiddenName|reeds/)
  expect(vm.find(s => s.id === 'rapidFire')?.data.lines).toContain('Sent ' + number(y.stats.prompts) + ' prompts')
})

test('agent instructions list exactly the supported stat keys and give a valid example', () => {
  const doc = readFileSync('ENRICHMENT.md', 'utf8')
  expect(doc.split('<!-- statKeys -->')[1].trim().split(/,\s*/)).toEqual(statKeys)
  const { value, dropped } = parseEnrichment(doc.split('```json')[1], 2026)
  expect(dropped).toEqual([])
  expect(value.eras).toHaveLength(3)
  expect(value.rapidFire).toHaveLength(4)
  const y = fixture()
  y.enrichment = applyEnrichment(y.stats, value, { projectLabels: [], extraTerms: [] }, dropped)
  expect(dropped).toEqual([])
})

test('checks substituted values against private terms and falls back on rejected rapid fire', () => {
  const y = fixture()
  const { value, dropped } = parse({
    title: { text: 'Experiment {prompts}', why: pair('Curiosity') },
    rapidFire: [{ stat: 'prompts', line: { public: 'private@example.com {prompts}', reveal: 'Sent {prompts}' } }],
  })
  const identity = 'Experiment ' + number(y.stats.prompts)
  y.enrichment = applyEnrichment(y.stats, value, { projectLabels: [], extraTerms: [identity] }, dropped)
  const vm = buildViewModel(y, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: false })
  expect(JSON.stringify(vm)).not.toContain(identity)
  expect(dropped.map(d => d.path)).toContain('rapidFire[0].line.public')
  expect(vm.find(s => s.id === 'rapidFire')?.data.lines).toHaveLength(4)
})

test('apply can recover the year from stats for callers parsing without a year', () => {
  const era = { from: '2025-01-01', to: '2025-12-31', label: pair('Earlier') }
  const { value, dropped } = parseEnrichment(JSON.stringify({ ...base, eras: [era] }))
  const result = applyEnrichment(fixture().stats, value, { projectLabels: [], extraTerms: [] }, dropped)
  expect(result?.eras).toEqual([])
  expect(dropped[0].path).toBe('eras[0]')
})
