import { built } from '../../src/viewer/scenes/built.js'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buildStory } from '../../src/viewer/story.js'
import { publicPayload, buildViewModel, type ViewOptions } from '../../src/core/viewmodel.js'
import type { Yearbook } from '../../src/core/yearbook.js'
import { copy, fallbackTitle, rapidLines } from '../../src/core/copy.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'
import { countTopics } from '../../src/core/topics.js'
import { derive } from '../../src/core/derive.js'

const fixture = (name = 'planted'): Yearbook =>
  JSON.parse(readFileSync('fixtures/yearbook.' + name + '.json', 'utf8'))
const options: ViewOptions = { mode: 'public', hiddenProjects: [], hiddenTopics: [], showCost: true }
const reveal: ViewOptions = { ...options, mode: 'reveal' }
const project = 'acme-secret-client', topic = 'PLANTED_TOPIC_XYZ', email = 'jane' + '@corp.com'
const ids = (y: Yearbook) => buildViewModel(y, options).map(s => s.id)

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []
}

test('scene order depends on CLI projects and enrichment', () => {
  const y = fixture()
  expect(ids(y)).toEqual(['cover', 'showingUp', 'rhythm', 'yourTop', 'eras', 'built', 'topTopics', 'bigOne',
    'rapidFire', 'crew', 'topModels', 'fuel', 'topMoves', 'growth', 'badges', 'title', 'summary'])
  delete y.enrichment
  expect(ids(y)).not.toContain('eras')
  expect(ids(y)).not.toContain('topTopics')
  y.stats.projects = []
  expect(ids(y)).not.toContain('built')
})

test('public excludes every planted string and project, reveal proves visibility and respects hiding', () => {
  const y = fixture()
  const visible = strings(buildViewModel(y, reveal)).join('\n')
  const publicVM = buildViewModel(y, options)
  expect(JSON.stringify(publicVM)).not.toMatch(/zorblax/i)
  const hidden = buildViewModel(y, { ...reveal, hiddenProjects: [project], hiddenTopics: [topic] })
  for (const secret of [project, topic, email]) {
    expect(visible).toContain(secret)
    expect(strings(publicVM).join('\n')).not.toContain(secret)
    expect(JSON.stringify(publicVM)).not.toContain(secret)
  }
  for (const secret of [project, topic]) expect(JSON.stringify(hidden)).not.toContain(secret)
  for (const { label } of y.stats.projects)
    expect(strings(publicVM).join('\n').toLowerCase()).not.toContain(label.toLowerCase())
})

test('guards nested enrichment while preserving a trusted fallback that overlaps a project', () => {
  const y = fixture()
  y.stats.models[0].name = 'mcp__private__get'
  y.stats.projects[0].label = 'Midnight'
  y.enrichment!.eras[0].label.public = 'PLANTED topic xyz'
  y.enrichment!.title = { text: 'Diagnosis', why: { public: email, reveal: 'ok' } }
  y.enrichment!.rapidFire[0] = { stat: 'prompts', line: { public: 'salary {stat}', reveal: 'ok' } }
  y.stats.activeDays = 30
  y.stats.peakHours = [1, 4]
  const before = structuredClone(y)
  const scenes = buildViewModel(y, options)
  expect(y).toEqual(before)
  for (const id of ['eras', 'rapidFire', 'title']) {
    const vm = scenes.find(s => s.id === id)!
    expect(vm.data.guarded).toEqual(expect.arrayContaining([expect.any(String)]))
  }
  expect(scenes.find(s => s.id === 'title')?.texts.title).toBe('The Midnight Tinkerer (Claude + Codex edition)')
  expect(JSON.stringify(scenes)).not.toMatch(/private|PLANTED topic|Diagnosis|@corp|salary/i)
})

test('MCP names are grouped without exposing server or raw tool names', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const tool of ['mcp__alpha__read', 'mcp__beta__write', 'custom_private'])
    b.add({ source: 'codex', kind: 'tool', sessionKey: 's', ts: Date.UTC(2026, 0), tool, project })
  b.add({ source: 'codex', kind: 'prompt', sessionKey: 's', ts: Date.UTC(2026, 0), project })
  const vm = buildViewModel({ ...fixture(), stats: derive(b.result(), { asOf: '', models: [] }) }, options)
  expect(strings(vm)).toContain('MCP tool')
  expect(JSON.stringify(vm)).not.toMatch(/alpha|beta|custom_private|mcp__/)
})

test('cost toggle covers both modes and breakdowns, numbers and long sessions use truthful copy', () => {
  const y = fixture()
  y.stats.cost.usd = 4812.23
  y.stats.tokens.total = 41000000
  y.stats.longestSession.minutes = 1620
  for (const mode of [options, reveal]) {
    const scenes = buildViewModel(y, mode)
    for (const id of ['fuel', 'summary']) {
      const copy = strings(scenes.find(s => s.id === id)?.texts).join(' ')
      expect(copy).toContain('≈ $4,812 of compute at API list prices')
      expect(copy).not.toMatch(/estimate/i)
    }
    expect(strings(scenes).join(' ')).toContain('41M')
    expect(strings(scenes).join(' ')).toContain('Your longest session: 27 hours')
    expect(JSON.stringify(buildViewModel(y, { ...mode, showCost: false }))).not.toMatch(/cost|usd|\$|4812|list prices/i)
  }
})

test('late transcript coverage is noted, under 30 days skips growth but retains year-long facts', () => {
  const y = fixture()
  const coverage = { from: '2026-01-01', to: '2026-12-31', transcriptFrom: '2026-12-02' }
  y.stats.coverage = y.meta.coverage = { 'claude-code': coverage }
  const scenes = buildViewModel(y, options)
  expect(ids(y)).not.toContain('growth')
  expect(scenes.find(s => s.id === 'topMoves')?.coverageNote).toContain('Dec 2')
  expect(scenes.find(s => s.id === 'fuel')?.coverageNote).toBeUndefined()
  coverage.transcriptFrom = '2026-12-03'
  expect(ids(y)).not.toContain('growth')
  expect(ids(y)).toEqual(expect.arrayContaining(['bigOne', 'rapidFire', 'title', 'summary']))
})

test('fallback title boundaries and rapid fire stat substitution', () => {
  const y = fixture('synthetic')
  delete y.enrichment
  for (const [hour, days, name] of [[0, 59, 'Midnight Tinkerer'], [5, 60, 'Early Commit'],
    [9, 149, 'Nine-to-Ship'], [18, 150, 'Twilight Shipper']] as const) {
    y.stats.peakHours[0] = hour
    y.stats.activeDays = days
    const scenes = buildViewModel(y, options)
    expect(strings(scenes.find(s => s.id === 'title'))).toContain('The ' + name + ' (Claude + Codex edition)')
    expect(scenes.find(s => s.id === 'rapidFire')?.data.lines).toHaveLength(4)
  }
  y.enrichment = { schemaVersion: 1, topics: [], eras: [],
    rapidFire: [{ stat: 'prompts', line: { public: 'Count {stat}', reveal: 'Hello {prompts}' } }] }
  y.stats.prompts = 1234
  expect(strings(buildViewModel(y, options))).toContain('Count 1,234')
  expect(strings(buildViewModel(y, reveal))).toContain('Hello 1,234')
})

test('rejects private input in each tiered slot with safe replacements and stable diagnostics', () => {
  const y = fixture()
  const e = y.enrichment!
  const secret = 'Moon_Side-Project'
  y.stats.projects[0].label = secret
  const line = { public: 'MOON side PROJECT', reveal: secret }
  e.title = { text: line.public, why: line, emoji: email }
  e.topics[0].category = topic
  e.eras[0].label = line
  e.bigOne = e.growth = line
  const address = 'jane' + '@corp.invalid'
  e.rapidFire[0].line = { public: address + ' {stat}', reveal: secret + ' {stat}' }
  const publicLine = e.rapidFire[0].line.public
  e.rapidFire[0].line.public = publicLine.replace(address, 'Sent')
  const control = buildViewModel(y, options).find(scene => scene.id === 'rapidFire')!
  expect(control.data.lines).toContain('Sent 1,668')
  // The domain alone must pass so that only the email check rejects the address.
  e.rapidFire[0].line.public = publicLine.replace('@', ' ')
  const domain = buildViewModel(y, options).find(scene => scene.id === 'rapidFire')!
  expect(domain.data.lines).toContain(address.replace('@', ' ') + ' 1,668')
  e.rapidFire[0].line.public = publicLine
  y.stats.models[0].name = secret
  const scenes = buildViewModel(y, options)
  const scene = (id: string) => scenes.find(v => v.id === id)!
  for (const id of ['title', 'summary', 'eras', 'topTopics', 'bigOne', 'growth', 'rapidFire'])
    expect(scene(id).data.guarded, id).toEqual(expect.arrayContaining([expect.any(String)]))
  expect(scene('title').data.guarded).toEqual(['title', 'why', 'emoji'])
  expect(scene('title').texts.title).toContain('The ')
  expect(scene('eras').data.eras).toContainEqual(expect.objectContaining({ label: 'Chapter 1' }))
  expect(scene('topTopics').data.rows).toEqual([{ label: 'Other interests', value: 42 }])
  expect(scene('rapidFire').data.guarded).toContain('lines:0')
  expect(scene('rapidFire').data.lines).toContain('You said thanks 417 times.')
  expect(JSON.stringify(scenes)).not.toMatch(/moon|planted_topic|@corp/i)
  expect(JSON.stringify(buildViewModel(y, { ...reveal, hiddenProjects: [secret] }))).not.toMatch(/moon/i)
})

test('tiered prose substitutes allowed stats and rejects invented values', () => {
  const y = fixture()
  y.enrichment!.bigOne = { public: 'Peak of {biggestDay.prompts}', reveal: 'Peak of 999' }
  y.enrichment!.growth = { public: 'Sent {prompts} prompts', reveal: 'Total {missing}' }
  expect(strings(buildViewModel(y, options))).toEqual(expect.arrayContaining(['Peak of 8', 'Sent 1,668 prompts']))
  expect(strings(buildViewModel(y, reveal)).join(' ')).not.toMatch(/999|missing/)
})

test('only reveal gets top three project facts and cost breakdowns, with hidden names removed throughout', () => {
  const y = fixture()
  y.meta.machines = 2
  y.stats.longestSession.project = project
  const scene = (id: string, o: ViewOptions) => buildViewModel(y, o).find(s => s.id === id)!
  expect(scene('built', options).data).not.toHaveProperty('projects')
  expect(scene('built', reveal).data.projects).toHaveLength(3)
  expect(scene('built', reveal).data.projects).toContainEqual(expect.objectContaining({ label: project, sessions: y.stats.projects[0].sessions }))
  expect(scene('fuel', options).data).not.toHaveProperty('byProject')
  expect(scene('fuel', reveal).data.byProject).toContainEqual(expect.objectContaining({ label: project }))
  expect(scene('fuel', reveal).data.byModel).toHaveLength(2)
  expect(scene('topTopics', options).data.rows).toEqual([{ label: 'Frontend', value: 42 }])
  expect(scene('topTopics', options).coverageNote).toMatch(/this machine/)
  expect(scene('topTopics', reveal).data.rows).toEqual([{ label: topic, value: 42 }])
  expect(scene('bigOne', reveal).data.longestSession).toHaveProperty('project', project)
  expect(JSON.stringify(buildViewModel(y, { ...reveal, hiddenProjects: [project] }))).not.toContain(project)
})

test('trusted copy, dates, source IDs, badges and categories survive collisions with private terms', () => {
  const y = fixture('synthetic')
  y.enrichment!.rapidFire = []
  y.stats.coverage = y.meta.coverage = {
    codex: { from: '2026-01-01', to: '2026-12-31', transcriptFrom: '2026-04-01' },
  }
  const labels = ['codex', 'claude', 'ai', 'year', 'tool', 'x', 'days', 'streak', 'web', '2026',
    'transcript', ...y.stats.badges.map(b => b.id)]
  y.stats.projects = labels.map(label => ({ ...y.stats.projects[0], label }))
  y.enrichment!.topics[0].match = ['day', 'session']
  const actual = buildViewModel(y, options)
  expect(actual.find(v => v.id === 'crew')?.data.sources).toEqual(y.meta.sources.map(source => expect.objectContaining({ source })))
  expect(actual.find(v => v.id === 'badges')?.data.badges).toEqual(
    y.stats.badges.map(({ id, name }) => expect.objectContaining({ id, name })))
  // Keep the project count constant for a full comparison.
  y.stats.projects.forEach((p, i) => { p.label = 'unrelated-' + i })
  y.enrichment!.topics[0].match = []
  expect(actual).toEqual(buildViewModel(y, options))
})

test('project and topic label matches guard enrichment only, with stable slot ids and prose fallbacks', () => {
  const y = fixture('synthetic')
  y.stats.projects[0].label = 'codex'
  y.enrichment!.topics[0].label = 'First session'
  const line = { public: 'We shipped codex all year', reveal: 'ok' }
  y.enrichment!.bigOne = line
  y.enrichment!.growth = { ...line, public: 'First session' }
  y.enrichment!.title = { text: 'codexify', why: line }
  const scenes = buildViewModel(y, options)
  const scene = (id: string) => scenes.find(v => v.id === id)!
  for (const id of ['bigOne', 'growth']) expect(scene(id).data.guarded).toEqual(['line'])
  expect(scene('bigOne').texts.line).toBe(scene('bigOne').texts.biggest)
  expect(scene('growth').texts.line).toBe(copy.growthLine(y.stats))
  expect(scene('title').texts.title).toBe(fallbackTitle(y.stats))
  expect(scene('title').data.guarded).toEqual(['title', 'why'])
  expect(scene('summary').data.guarded).toEqual(['title'])
})

test('crew uses only fixed public family names and keeps raw names in visible Reveal rows', () => {
  const y = fixture()
  const model = y.stats.models[0]
  y.stats.models = ['claude-opus', 'claude-sonnet', 'gpt-astra', 'gpt-sol', 'o', 'private-family']
    .map((family, i) => ({ ...model, family, name: 'raw-model-' + i }))
  y.stats.models.push({ ...model, name: 'another-version', family: 'claude-opus' })
  const crew = (o: ViewOptions) => buildViewModel(y, o).find(v => v.id === 'crew')!.data.models
  expect(strings(crew(options))).toEqual(['Claude Opus', 'Claude Sonnet', 'GPT Astra', 'GPT Sol', 'OpenAI o-series', 'Other'])
  const total = Object.values(model.tokens).reduce((sum, n) => sum + n, 0)
  expect(crew(options)).toContainEqual({ name: 'Claude Opus', messages: 2 * model.messages, tokens: 2 * total })
  expect(strings(crew(reveal))).toEqual(y.stats.models.map(m => m.name))
  expect(strings(crew({ ...reveal, hiddenProjects: ['raw-model-0'] }))).not.toContain('raw-model-0')
})

test('peak wraps at midnight with padded hours', () => {
  expect(copy.peak([21, 0])).toBe('21:00–00:00')
})

test('session chooses units and singular after rounding', () => {
  expect(copy.session(90)).toContain('1 hour 30 minutes.')
  expect(copy.session(59.97)).toContain('1 hour.')
  expect(copy.session(60.01)).toContain('1 hour.')
  expect(copy.session(119.99)).toContain('2 hours.')
})

test('six repeated facts with sparse transcripts get six distinct safe replacements', () => {
  const y = fixture('synthetic')
  y.stats.phrases.thanks = 0
  y.stats.coverage = y.meta.coverage = {
    codex: { from: '2026-01-01', to: '2026-12-31', transcriptFrom: '2026-12-25' },
  }
  y.enrichment!.rapidFire = Array(6).fill(y.enrichment!.rapidFire[2])
  const burst = buildViewModel(y, options).find(scene => scene.id === 'rapidFire')!
  const lines = burst.data.lines as string[]
  expect(new Set(lines).size).toBe(6)
  expect(lines.join(' ')).not.toMatch(/days together|tool calls|interrupt/i)
})

test('rankings order measured activity, aggregate families and guard both topic tiers', () => {
  const y = fixture()
  y.stats.models.push({ ...y.stats.models[0], name: project })
  y.stats.projects[1].activeDays = 201
  y.stats.projects[1].commits = 7
  y.enrichment!.topics.push({ category: 'Frontend', label: 'Layouts', match: [], count: 8 })
  const rows = (id: string, opts = options) => buildViewModel(y, opts).find(v => v.id === id)?.data.rows
  expect(rows('topProjects')).toBeUndefined()
  expect(rows('topProjects', reveal)).toMatchObject([
    { label: 'bluebird', value: 201, commits: 7 }, {}, {}, {},
  ])
  expect(rows('topModels')).toEqual([{ label: 'Claude Opus', value: 1000 }, { label: 'GPT', value: 668 }])
  expect(rows('topTopics')).toEqual([{ label: 'Frontend', value: 42 }])
  expect(rows('topTopics', { ...reveal, hiddenTopics: [topic] })).toEqual([{ label: 'Layouts', value: 8 }])
  expect(rows('topMoves')).toMatchObject([{ label: 'editing files', value: 417 }, {}, {}, {}, {}])
  const groups = buildViewModel(y, options).find(v => v.id === 'yourTop')!.data.groups
  expect(groups).toMatchObject([
    { rows: [{ label: 'May', value: 152 }, {}, {}] },
    { rows: [{}, {}, {}] },
    { rows: [{ label: '21:00', value: 204 }, {}, {}] },
  ])
  y.enrichment!.topics[0].category = project
  expect(JSON.stringify(rows('topTopics'))).not.toContain(project)
  delete y.enrichment
  expect(rows('topTopics')).toBeUndefined()
})

test('project totals and ranked moves reflect only eligible rows', () => {
  const y = fixture('synthetic')
  for (const mode of [options, reveal]) {
    const scenes = buildViewModel(y, { ...mode, hiddenProjects: ['paper-kite'] })
    expect(scenes.find(v => v.id === 'built')?.texts.projects).toBe('3 projects')
    if (mode === reveal) expect(scenes.find(v => v.id === 'topProjects')?.data.projectCount).toBe(3)
    expect(strings(scenes.find(v => v.id === 'topMoves'))).not.toContain('other tools')
    expect(scenes.at(-1)?.data.panels).toContainEqual(['Active hours', '≈ 157'])
    expect(scenes.at(-1)?.data.panels).toContainEqual(['Top model', 'GPT'])
    expect(scenes.at(-1)?.texts.hours).toBe('About 157 hours')
  }
})

test('rapid facts omit zero counts even when replacements run out', () => {
  const y = fixture('synthetic')
  y.stats.hours.fill(0)
  y.stats.months.fill(0)
  y.stats.prompts = y.stats.toolCalls = y.stats.interrupts = y.stats.phrases.thanks = y.stats.longestStreak.days = 0
  const lines = buildViewModel(y, options).find(v => v.id === 'rapidFire')!.data.lines
  expect(lines).toEqual(['1,084 conversations started.'])
})

test('zero matches disappear from topic rankings and streaks read naturally', () => {
  const book = fixture()
  book.enrichment!.topics[0].count = 0
  for (const mode of [options, reveal]) {
    const scenes = buildViewModel(book, mode)
    expect(scenes.some(s => s.id === 'topTopics')).toBe(false)
  }
  for (const days of [8, 11, 18, 80]) {
    book.stats.longestStreak.days = days
    expect(buildViewModel(book, options).find(s => s.id === 'showingUp')!.texts.streak).toBe(days + '-day streak')
    expect(rapidLines(book.stats, true).map(l => l.line)).toContain(days + ' days in a row.')
  }
})

test('sessions are unioned within each public category', async () => {
  const y = fixture()
  async function* events() {
    yield { source: 'codex' as const, kind: 'prompt' as const, sessionKey: 'one', ts: 1, text: 'saffron harvest' }
  }
  const topics = ['saffron', 'harvest'].map(label => ({ category: 'Personal', match: [label], label }))
  y.enrichment = await countTopics({ ...y.enrichment!, topics }, events())
  const rows = (o: ViewOptions) => buildViewModel(y, o).find(vm => vm.id === 'topTopics')?.data.rows
  expect(rows(options)).toEqual([{ label: 'Personal', value: 1 }])
  expect(rows(reveal)).toHaveLength(2)
})

test('history-only coverage cannot produce transcript scenes', () => {
  const y = fixture()
  y.stats.coverage = y.meta.coverage = { codex: { from: '2026-01-01', to: '2026-12-31' } }
  expect(ids(y)).not.toContain('topMoves')
  expect(ids(y)).not.toContain('growth')
  y.stats.coverage = y.meta.coverage = {
    'claude-code': { from: '2026-01-01', to: '2026-12-31', transcriptFrom: '2026-03-01', transcriptTo: '2026-03-10' },
  }
  expect(ids(y)).not.toContain('topMoves')
})

test('the dial passes through numeric slots and local time while respecting project visibility', () => {
  const y = fixture()
  const trace = { minutes: 1872, prompts: 4, start: '2026-03-08T23:10', activity: [1, 0, 3] }
  y.stats.longestSession = { ...trace, project }
  const session = (o: ViewOptions) => buildViewModel(y, o).find(s => s.id === 'bigOne')!.data.longestSession
  expect(session(options)).toEqual(trace)
  expect(session(reveal)).toEqual(y.stats.longestSession)
  expect(session({ ...reveal, hiddenProjects: [project] })).toEqual(trace)
})

test('fuel ranks by dollars and distinguishes missing attribution from hidden or unlisted projects', () => {
  const y = fixture('synthetic')
  y.stats.cost.usd = 26000
  y.stats.cost.byModel = { first: 500, second: 19000, third: 6500 }
  y.stats.projects.forEach((p, i) => { p.costUsd = y.stats.cost.byProject[p.label] = [1000, 7000, 3000, 2000][i] })
  const fuel = (o: ViewOptions) => buildViewModel(y, o).find(s => s.id === 'fuel')!
  expect(fuel(reveal).data).toMatchObject({
    byProject: [7000, 3000, 2000, 1000].map(costUsd => ({ costUsd })),
    byModel: [19000, 6500, 500].map(costUsd => ({ costUsd })), unlinkedUsd: 13000,
  })
  expect(fuel({ ...reveal, hiddenProjects: [y.stats.projects[1].label] }).data.unlinkedUsd).toBe(13000)
  for (const o of [options, { ...reveal, showCost: false }]) {
    expect(fuel(o).data).not.toHaveProperty('unlinkedUsd')
    expect(fuel(o).coverageNote).toBeUndefined()
  }
  y.stats.projects[0].costUsd = y.stats.cost.byProject[y.stats.projects[0].label] = 11400
  expect(fuel(reveal).data.unlinkedUsd).toBe(2600)
  expect(fuel(reveal).coverageNote).toBeUndefined()
  y.stats.projects[0].costEstimated = true
  expect(fuel(reveal).coverageNote).toBe(copy.projectEstimate)
  y.stats.cost.byProject[y.stats.projects[1].label] = 0
  expect(fuel(reveal).coverageNote).toContain(copy.projectEstimate)
  expect(fuel(reveal).coverageNote).toContain(copy.projectCoverage)
  expect(fuel(reveal).data.byProject).toHaveLength(3)
  y.stats.cost.usd = .10
  y.stats.cost.byProject = { [y.stats.projects[0].label]: .09 }
  expect(fuel(reveal).coverageNote).toBe(copy.projectEstimate)
})

test('late coverage shows the detailed range and explains retention only for Claude Code', () => {
  const y = fixture()
  const range = { from: '2026-01-01', to: '2026-12-31', transcriptFrom: '2026-11-10', transcriptTo: '2026-12-12' }
  const note = () => buildViewModel(y, options).find(s => s.id === 'showingUp')!.coverageNote
  y.stats.coverage = y.meta.coverage = { 'claude-code': range }
  expect(note()).toBe('Detailed data: Nov 10 – Dec 12 (Claude Code keeps 30 days)')
  y.stats.coverage = y.meta.coverage = { codex: { ...range, transcriptTo: undefined } }
  expect(note()).toBe('Detailed data: Nov 10 – Dec 31')
  y.stats.coverage['claude-code'] = { ...range, transcriptFrom: '2026-01-01' }
  expect(note()).toBe('Detailed data: Nov 10 – Dec 12')
})

test('a resumed session keeps both prompted projects in Built and Top Projects', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const [i, project] of ['first', 'second'].entries())
    b.add({ source: 'codex', sessionKey: 'shared', kind: 'prompt', project, ts: Date.UTC(2026, 0, i + 1) })
  const y = fixture('synthetic')
  y.stats = derive(b.result(), { asOf: '', models: [] })
  delete y.enrichment
  expect(y.stats.sessions).toBe(1)
  expect(y.stats.projects[1]).toMatchObject({ sessions: 0, prompts: 1, activeDays: 1 })
  const scenes = buildViewModel(y, reveal)
  const scene = scenes.find(v => v.id === 'built')!
  expect.soft(scene.data.projectCount).toBe(2)
  expect.soft(built.copy(scene).details).toContain('second  ·  1 active day')
  expect(scenes.find(v => v.id === 'topProjects')?.data.rows).toContainEqual(
    expect.objectContaining({ label: 'second', value: 1 }))
  expect(JSON.stringify(buildViewModel(y, { ...reveal, hiddenProjects: ['second'] }))).not.toContain('second')
})

test('public projection keeps the guarded Public cards with either cost setting, even if Reveal is requested', () => {
  const book = fixture()
  const original = structuredClone(book)
  const payload = publicPayload(book, [])
  expect(payload.kind).toBe('yearwoven.public')
  const json = JSON.stringify(payload)
  for (const term of [project, topic, email, 'Zorblax', ...book.stats.models.map(m => m.name)])
    expect(json.includes(term), term).toBe(false)
  for (const showCost of [true, false]) {
    const expected = buildStory(book, { ...options, showCost })
    const actual = buildStory(JSON.parse(json), { ...reveal, showCost })
    const visible = (cards: typeof actual) => cards.map(({ scene, vm }) => ({
      id: vm.id, mode: vm.mode, heading: vm.texts.heading, copy: scene.copy(vm), note: vm.coverageNote,
    }))
    expect(visible(actual)).toEqual(visible(expected))
  }
  expect(book).toEqual(original)
})

test.each([
  ['Zylo', '今年はZyloを作った'],
  ['Zylo', '今年はＺｙｌｏを作った'],
  ['Blue & Bird', 'Blue &amp;amp; Bird'],
  ['青空帳簿', '今年は青空帳簿を作った'],
  ['Blue & Bird', 'Blue &amp; Bird'],
  ['Blue & Bird', 'Blue &AMP; Bird'],
])('normal and hosted Public replace project %s in %s', (label, text) => {
  const book = fixture('synthetic')
  book.stats.projects[0].label = label
  book.enrichment!.title = { text, why: { public: 'A new chapter', reveal: 'test' } }
  const hosted = publicPayload(book, [])
  for (const scenes of [buildViewModel(book, options), hosted.scenes])
    expect.soft(scenes.find(vm => vm.id === 'title')!.texts.title).toBe(fallbackTitle(book.stats))
  for (const term of [label, text]) expect.soft(JSON.stringify(hosted).includes(term)).toBe(false)
})

test('hosted scenes omit suppressed prose, emoji, diagnostics and unused data', () => {
  const book = fixture('synthetic')
  book.enrichment!.bigOne = { public: 'Embervault migration took {biggestDay.prompts} prompts', reveal: 'test' }
  book.enrichment!.title = { text: book.stats.projects[0].label, emoji: 'hiddenquill',
    why: { public: 'A new chapter', reveal: 'test' } }
  book.stats.longestSession.lowerBound = true
  const payload = publicPayload(book, [])
  const json = JSON.stringify(payload)
  for (const term of ['Embervault', 'hiddenquill', 'lowerBound', 'guarded', 'repeatsBiggest', 'activeMinutes', 'categories', 'costUsd'])
    expect.soft(json.includes(term), term).toBe(false)
  const big = buildStory(payload, options).find(card => card.vm.id === 'bigOne')!
  expect(big.scene.copy(big.vm)).toMatchObject({ headline: expect.stringContaining('18'), details: [expect.stringContaining('8'), ''] })
  book.enrichment!.bigOne.public = 'A memorable afternoon'
  expect(JSON.stringify(publicPayload(book, []))).toContain('A memorable afternoon')
})

test('legacy counters stay intact for normal playback and become numbers only when hosted', () => {
  const book = fixture('synthetic')
  const legacy = { quartzbramble: 0 }
  Object.assign(book.stats.cost.bySource, { legacy })
  for (const mode of [options, reveal]) {
    const summary = buildViewModel(book, mode).find(vm => vm.id === 'summary')!
    expect.soft(summary.data.textures).toMatchObject({ 'API list prices': Object.values(book.stats.cost.bySource) })
  }
  const summary = publicPayload(book, []).scenes.find(vm => vm.id === 'summary')!
  expect(summary.data.textures).toMatchObject({ 'API list prices': [...Object.values(book.stats.cost.bySource).slice(0, -1), 0] })
})

test.each(['byModel', 'unpriced'] as const)('hosted wording rejects IDs found only in cost.%s', source => {
  const book = fixture('synthetic')
  const id = source === 'byModel' ? 'Novaquartz' : 'Lapisspark'
  expect(JSON.stringify(book)).not.toContain(id)
  if (source === 'byModel') book.stats.cost.byModel[id] = 5
  else book.stats.cost.unpriced.push(id)
  book.enrichment!.title = { text: id, why: { public: id, reveal: 'test' } }
  const payload = publicPayload(book, [])
  expect.soft(JSON.stringify(payload).includes(id)).toBe(false)
  expect(payload.scenes.find(vm => vm.id === 'title')!.texts).toMatchObject({
    title: fallbackTitle(book.stats), why: copy.why(book.stats),
  })
})

test.each([
  'Spent USD{prompts}', 'Spent {sessions}USD', 'Spent U.S.D. {prompts}', 'Spent {sessions} U.S.D.',
  'Spent EUR {sessions}', 'Spent {sessions}EUR', 'Spent €{sessions}', 'Spent {sessions} €',
  'Spent ${prompts}', 'Spent {prompts}$', 'Spent {sessions} dollars',
])('hosted --no-cost checks prices after interpolation in %s', text => {
  const book = fixture('synthetic')
  book.enrichment!.title = { text, why: { public: 'A new chapter', reveal: 'test' } }
  const title = (noCost: boolean) => publicPayload(book, [], noCost).scenes.find(vm => vm.id === 'title')!.texts.title
  expect(title(false)).toMatch(/^Spent .*\d/)
  expect(title(true)).toBe(fallbackTitle(book.stats))
})

test.each([
  'API spend USD987654.321', 'Rates as of March 17, 2098', '17 March 2098', '2098-03-17', '03/17/2098',
  'Mar 17, 2098', '17.03.2098', '03-17-2098', 'USD: 42', '42.50 EUR', '42 &euro;',
  'Rates as of March 17th, 2098', 'Rates as of 17th March 2098', 'API rates 2098-3-17', 'API spend 987654.321 US dollars',
])('hosted --no-cost replaces pricing category %s', category => {
  const book = fixture('synthetic')
  Object.assign(book.stats.cost, { usd: 987654.321, asOf: '2098-03-17' })
  book.enrichment!.topics = [{ category, label: 'Seashell', match: [], count: 2 }]
  const topics = publicPayload(book, [], true).scenes.find(vm => vm.id === 'topTopics')!
  expect(topics.data.rows).toEqual([{ label: copy.category, value: 2 }])
})

// --no-cost fails closed: any currency mention falls back, even a harmless one.
test.each(['Shell $HOME tricks', 'Doll art', 'USD notes'])('only hosted --no-cost drops currency-like title %s', text => {
  const book = fixture('synthetic')
  book.enrichment!.title = { text, why: { public: 'A new chapter', reveal: 'test' } }
  const title = (noCost: boolean) => publicPayload(book, [], noCost).scenes.find(vm => vm.id === 'title')!.texts.title
  expect(title(false)).toBe(text)
  expect(title(true)).not.toBe(text)
})

test.each([
  'Spent {prompts} US dollars', 'Spent {tokens.total}$', '支出USD{prompts}', 'Counted {prompts} $HOME scripts',
])('hosted --no-cost drops currency wording in %s', text => {
  const book = fixture('synthetic')
  book.stats.cost.asOf = '2098-03-17'
  book.enrichment!.title = { text, why: { public: 'A new chapter', reveal: 'test' } }
  const payload = JSON.stringify(publicPayload(book, [], true))
  expect(payload).not.toMatch(/dollars|\$|USD|17th|2098/)
})

test('NFC and decomposed short Git names stay below the four-character cutoff', () => {
  const book = fixture('synthetic')
  const text = 'Winter work with Zév'
  book.enrichment!.title = { text, why: { public: 'A new chapter', reveal: 'test' } }
  for (const name of ['Zév Moon', 'Ze\u0301v Moon'])
    expect(publicPayload(book, [name]).scenes.find(vm => vm.id === 'title')!.texts.title).toBe(text)
})
