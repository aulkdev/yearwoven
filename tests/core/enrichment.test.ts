import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { copy, fallbackTitle, number } from '../../src/core/copy.js'
import { applyEnrichment, parseEnrichment, sensitiveWords } from '../../src/core/enrichment.js'
import { canonicalStatKeys } from '../../src/core/stat-values.js'
import { buildViewModel } from '../../src/core/viewmodel.js'
import type { Yearbook } from '../../src/core/yearbook.js'

const fixture = (): Yearbook => JSON.parse(readFileSync('fixtures/yearbook.planted.json', 'utf8'))
const base = { schemaVersion: 1, topics: [], eras: [], rapidFire: [] }
const pair = (text: string) => ({ public: text, reveal: text })
const parse = (fields: object) => parseEnrichment(JSON.stringify({ ...base, ...fields }), 2026)

test('parses fenced json with prose around it and stops after the first object', () => {
  const data = { ...base, growth: pair('Keep "going" {prompts}') }
  const raw = 'Here you go\n```json\n' + JSON.stringify({ ...data, unknown: '} ["' }) + '\n```\nThen {}'
  expect(parseEnrichment(raw)).toMatchObject({ value: data, dropped: [] })
})

test('rejects invalid envelopes, deep objects and oversized UTF-8 input without quoting it', () => {
  for (const raw of ['nothing', '{"private":}', '{"schemaVersion":2}', '{']) {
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
  expect(value.topics).toHaveLength(2)
  expect(value.topics[1].label).toBe('x'.repeat(47) + '…')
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
    growth: pair('HiddenName'), bigOne: pair('More Oboe'),
    rapidFire: [{ stat: 'prompts', line: pair('Sent {prompts} prompts') }],
  })
  y.enrichment = applyEnrichment(y.stats, value, { projectLabels: [], extraTerms: ['HiddenName'] }, dropped)
  expect(y.enrichment?.topics.map(t => t.category)).toEqual([copy.category, 'Personal', 'Personal', 'Personal', 'Music'])
  expect(y.enrichment?.title?.text).toBe(fallbackTitle(y.stats))
  expect(y.enrichment?.title?.why).toEqual({ public: '', reveal: project })
  expect(dropped.map(d => d.path)).toEqual(expect.arrayContaining(['title.text', 'title.why.public', 'growth.public', 'bigOne.public']))
  const vm = buildViewModel(y, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
  expect(JSON.stringify(vm)).not.toMatch(/ZinniaVault|planted@example.com|HiddenName|reeds/)
  expect(vm.find(s => s.id === 'rapidFire')?.data.lines).toContain('Sent ' + number(y.stats.prompts) + ' prompts')
})

test('agent instructions list exactly the supported stat keys and give a valid example', () => {
  const doc = readFileSync('ENRICHMENT.md', 'utf8')
  expect(doc.split('<!-- statKeys -->')[1].trim().split(/,\s*/)).toEqual(canonicalStatKeys)
  expect(doc.split('<!-- sensitive -->')[1].trim().split(/,\s*/)).toEqual(sensitiveWords)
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

const guard = { projectLabels: [], extraTerms: [] }
const topic = (category: string) => ({ category, label: 'Diffing', match: ['review'] })
const view = { mode: 'public' as const, showCost: true }

test('prefers a json fence and skips earlier placeholders, examples and stray brackets', () => {
  const json = JSON.stringify(base)
  for (const raw of ['using {prompts} placeholders: ' + json, 'Notes: see [1 ' + json, '{"bad":} ' + json, '{"note":"example"} ' + json,
    'using {prompts} placeholders: {"schemaVersion":2}\n```json\n' + json + '\n```'])
    expect(parseEnrichment(raw).value).toEqual(base)
})

test('categories allow single digits in names but reject braces, numbers and phone fragments', () => {
  const topics = ['3D printing', 'Web3', '{prompts}', 'a}', 'A42B', '42', 'Phone １２０', '+1 (2) 3-4', 'Arts 7'].map(topic)
  const { value, dropped } = parse({ topics })
  expect(value.topics).toEqual(topics.slice(0, 2))
  expect(dropped.map(d => d.path)).toEqual(topics.slice(2).map((_, i) => `topics[${i + 2}].category`))
})

test('truncates only Reveal labels and keeps emoji joiners inside emoji', () => {
  const label = 'A patient exploration of accessible interfaces and forms'
  const { value, dropped } = parse({ topics: [{ ...topic('Arts'), label }],
    eras: [{ from: '2026-03-01', to: '2026-04-01', label: { public: 'Spring', reveal: label } }],
    growth: pair('🧑🏽‍💻 a\u200db\u202e') })
  expect(value.topics[0].label).toBe('A patient exploration of accessible interfaces…')
  expect(value.eras[0].label.reveal).toBe(value.topics[0].label)
  expect(value.growth?.reveal).toBe('🧑🏽‍💻 ab')
  expect(dropped).toEqual(['topics[0].label', 'eras[0].label.reveal'].map(path => ({ path, reason: 'truncated' })))
})

test('guard rejects even common compounds matching complete project names', () => {
  const y = fixture()
  const names = ['Code review', 'Releases', 'Voice and audio', 'Security', 'Interface design', 'Personas', 'Planning']
  const projects = ['CodeReview', 'releases', 'voice_and.audio', 'security', 'interface/design', 'personas', 'planning', 'busiest-day']
  y.stats.projects = projects.map(label => ({ ...y.stats.projects[0], label }))
  const { value, dropped } = parse({ topics: [...names, 'Zinnia review', 'Diffing', 'Hidden'].map(topic),
    bigOne: pair('The busiest day packed in {biggestDay.prompts} prompts') })
  y.enrichment = applyEnrichment(y.stats, value, { projectLabels: ['ZinniaReview'], extraTerms: ['Hidden'] }, dropped)
  expect(y.enrichment.topics.map(t => t.category)).toEqual(Array(10).fill(copy.category))
  expect(y.enrichment.bigOne?.public).toBe('')
  expect(dropped.map(d => d.reason)).toEqual([...Array(8).fill('project'), 'topic', 'topic', 'project'])
  expect(JSON.stringify(dropped)).not.toMatch(/Zinnia|Hidden|Diffing/)
  y.enrichment.topics.forEach(t => t.count = 1)
  const scenes = buildViewModel(y, { ...view, hiddenProjects: [], hiddenTopics: ['Diffing'] })
  expect(JSON.stringify(scenes)).not.toContain('Code review')
  expect(scenes.some(s => s.id === 'topProjects')).toBe(false)
})

test('sensitive category variants match whole words', () => {
  const words = ['Banks', 'Banking tools', 'money', 'loan', 'Loans', 'Tax', 'taxes', 'taxi', 'riverbank', 'bankruptcy']
  const result = applyEnrichment(fixture().stats, parse({ topics: words.map(topic) }).value, guard)
  expect(result.topics.map(t => t.category)).toEqual([...Array(7).fill('Personal'), ...words.slice(7)])
})

test('uses viewer templates without guarded markers for applied empty public lines', () => {
  const y = fixture()
  const bad = pair('private@example.com')
  const { value } = parse({ growth: bad, bigOne: bad, title: { text: 'Explorer', why: bad } })
  y.enrichment = applyEnrichment(y.stats, value, guard)
  expect([y.enrichment.growth?.public, y.enrichment.bigOne?.public, y.enrichment.title?.why.public]).toEqual(['', '', ''])
  const scenes = buildViewModel(y, { ...view, hiddenProjects: [], hiddenTopics: [] })
  for (const [id, key, text] of [['growth', 'line', copy.growthLine(y.stats)], ['bigOne', 'line', copy.biggest(y.stats.biggestDay)],
    ['title', 'why', copy.why(y.stats)]]) {
    const scene = scenes.find(s => s.id === id)!
    expect(scene.texts[key]).toBe(text)
    expect(scene.data.guarded).toBeUndefined()
  }
})

test('applies stat availability and deduplicates aliases in source order', () => {
  const rapidFire = ['phrases.thanks', 'thanks', 'sorry', 'tools', 'toolCalls', 'prompts'].map(stat => ({ stat, line: pair('Made {' + stat + '}') }))
  const { value, dropped } = parse({ rapidFire })
  const result = applyEnrichment(fixture().stats, value, guard, dropped)
  expect(result.rapidFire).toEqual([rapidFire[0], rapidFire[3], rapidFire[5]])
  expect(dropped.map(d => d.reason)).toEqual(['duplicate stat', 'stat not available', 'duplicate stat'])
})

test('extends year edges and bridges gaps up to seven days, leaving larger gaps', () => {
  const eras = [['02-01', '02-28'], ['03-08', '06-30'], ['08-01', '10-31']]
    .map(([from, to]) => ({ from: '2026-' + from, to: '2026-' + to, label: pair('Season') }))
  const { value } = parse({ eras })
  const result = applyEnrichment(fixture().stats, value, guard)
  expect(result.eras.map(e => [e.from, e.to])).toEqual([['2026-01-01', '2026-03-07'],
    ['2026-03-08', '2026-06-30'], ['2026-08-01', '2026-12-31']])
  expect(value.eras).toEqual(eras)
})

test('sensitive prose and distinctive keywords are guarded during apply and display', () => {
  const y = fixture()
  const { value } = parse({ title: { text: 'Code review', why: pair('You love dating') },
    topics: [{ label: 'Growing spices', category: 'Saffron', match: ['saffron', 'review'] }] })
  value.topics[0].count = 1
  const applied = applyEnrichment(y.stats, value, guard)
  expect.soft(applied.title?.why.public).toBe('')
  expect.soft(applied.title?.text).toBe('Code review')
  expect.soft(applied.topics[0].category).toBe(copy.category)
  y.enrichment = value
  expect(JSON.stringify(buildViewModel(y, { ...view, hiddenProjects: [], hiddenTopics: [] }))).not.toMatch(/dating|saffron/i)
})

test('unavailable transcript placeholders are dropped even in free prose', () => {
  const y = fixture()
  y.stats.coverage = {}
  const { value, dropped } = parse({ bigOne: pair('About {activeHours} hours') })
  expect(applyEnrichment(y.stats, value, guard, dropped).bigOne?.public).toBe('')
  expect(dropped).toContainEqual({ path: 'bigOne.public', reason: 'stat not available' })
  expect(dropped).toContainEqual({ path: 'bigOne.reveal', reason: 'stat not available' })
})

test('a compound keyword is not exempt just because its components are common', () => {
  const { value } = parse({ topics: [{ label: 'Planting bulbs', category: 'BlueGarden', match: ['BlueGarden'] }] })
  expect(applyEnrichment(fixture().stats, value, guard).topics[0].category).toBe(copy.category)
})
