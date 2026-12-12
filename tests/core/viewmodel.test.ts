import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buildViewModel, type ViewOptions } from '../../src/core/viewmodel.js'
import type { Yearbook } from '../../src/core/yearbook.js'
import { guardPublic } from '../../src/core/public-guard.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'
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

test('scene order matches §7 and depends on CLI projects, web sources and enrichment', () => {
  const y = fixture()
  y.meta.sources.push('claude-web')
  expect(ids(y)).toEqual(['cover', 'showingUp', 'rhythm', 'eras', 'built', 'explored', 'bigOne',
    'rapidFire', 'crew', 'fuel', 'growth', 'badges', 'title', 'summary'])
  delete y.enrichment
  y.meta.sources = ['chatgpt']
  expect(ids(y)).not.toContain('eras')
  expect(ids(y)).not.toContain('built')
  expect(ids(y)).toEqual(expect.arrayContaining(['explored', 'rapidFire', 'title']))
  y.stats.projects[0].commits = 1
  expect(ids(y)).toContain('built')
  y.meta.sources = ['codex']
  y.stats.projects = []
  expect(ids(y)).not.toContain('built')
  expect(ids(y)).not.toContain('explored')
})

test('public excludes every planted string and project, reveal proves visibility and respects hiding', () => {
  const y = fixture()
  y.meta.sources.push('chatgpt')
  const visible = strings(buildViewModel(y, reveal)).join('\n')
  const publicVM = buildViewModel(y, options)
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

test('guards nested slots, copy and fallback collisions without echoing rejected content', () => {
  const y = fixture()
  y.stats.models[0].name = 'mcp__private__get'
  y.stats.projects[0].label = 'Midnight'
  y.enrichment!.eras[0].label.public = 'PLANTED topic xyz'
  y.enrichment!.title = { text: 'Diagnosis', why: { public: email, reveal: 'ok' } }
  y.enrichment!.rapidFire[0] = { stat: 'prompts', line: { public: 'salary {stat}', reveal: 'ok' } }
  y.stats.peakHours = [1, 4]
  const before = structuredClone(y)
  const scenes = buildViewModel(y, options)
  expect(y).toEqual(before)
  for (const id of ['crew', 'eras', 'rapidFire', 'title']) {
    const vm = scenes.find(s => s.id === id)!
    expect(vm.data.guarded).toEqual(expect.arrayContaining([expect.any(String)]))
  }
  for (const value of strings(scenes)) {
    expect(guardPublic(value, { projectLabels: y.stats.projects.map(p => p.label), extraTerms: [topic] }), value).toEqual({ ok: true })
    expect(value).not.toContain('private')
  }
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
      expect(copy).toContain('$4,812 of API compute at list prices')
      expect(copy).toMatch(/estimate/i)
    }
    expect(strings(scenes).join(' ')).toContain('41M')
    expect(strings(scenes).join(' ')).toContain('kept one session going for 27 hours')
    expect(JSON.stringify(buildViewModel(y, { ...mode, showCost: false }))).not.toMatch(/cost|usd|\$|4812|list prices/i)
  }
})

test('late transcript coverage is noted, under 30 days skips growth but retains year-long facts', () => {
  const y = fixture()
  const coverage = { from: '2026-01-01', to: '2026-12-31', transcriptFrom: '2026-12-02' }
  y.stats.coverage = y.meta.coverage = { 'claude-code': coverage }
  const scenes = buildViewModel(y, options)
  expect(scenes.find(s => s.id === 'growth')?.coverageNote).toContain('Dec 2')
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
    expect(strings(scenes.find(s => s.id === 'title'))).toContain('The ' + name + ' (bilingual edition)')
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
  y.meta.sources.push('chatgpt')
  const e = y.enrichment!
  const secret = 'Moon_Side-Project'
  y.stats.projects[0].label = secret
  const line = { public: 'MOON side PROJECT', reveal: secret }
  e.title = { text: line.public, why: line, emoji: email }
  e.topics[0].category = topic
  e.eras[0].label = line
  e.bigOne = e.growth = line
  e.rapidFire[0].line = { public: email, reveal: secret + ' {stat}' }
  y.stats.models[0].name = secret
  const scenes = buildViewModel(y, options)
  const scene = (id: string) => scenes.find(v => v.id === id)!
  for (const id of ['title', 'summary', 'eras', 'explored', 'bigOne', 'growth', 'rapidFire', 'crew'])
    expect(scene(id).data.guarded, id).toEqual(expect.arrayContaining([expect.any(String)]))
  expect(scene('title').data.guarded).toEqual(['title', 'why', 'emoji'])
  expect(scene('title').texts.title).toContain('The ')
  expect(scene('eras').data.eras).toContainEqual(expect.objectContaining({ label: 'Chapter 1' }))
  expect(scene('explored').data.topics).toEqual([{ label: 'Other interests', count: 42 }])
  expect(scene('rapidFire').data.lines).toContain('You said thanks 417 times. Your AI noticed.')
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

test('a CLI source alongside a web-only project does not unlock built', () => {
  const y = fixture()
  y.meta.sources.push('chatgpt')
  const b = new StatsBuilder(2026, 'UTC')
  b.add({ source: 'chatgpt', kind: 'prompt', ts: Date.UTC(2026, 0), sessionKey: 'web', project })
  b.add({ source: 'codex', kind: 'prompt', ts: Date.UTC(2026, 0), sessionKey: 'cli' })
  y.stats = derive(b.result(), { asOf: '', models: [] })
  expect(ids(y)).not.toContain('built')
})

test('only reveal gets top three project facts and cost breakdowns, with hidden names removed throughout', () => {
  const y = fixture()
  y.meta.sources.push('claude-web')
  y.meta.machines = 2
  y.stats.longestSession.project = project
  const scene = (id: string, o: ViewOptions) => buildViewModel(y, o).find(s => s.id === id)!
  expect(scene('built', options).data).not.toHaveProperty('projects')
  expect(scene('built', reveal).data.projects).toHaveLength(3)
  expect(scene('built', reveal).data.projects).toContainEqual(expect.objectContaining({ label: project, sessions: y.stats.projects[0].sessions }))
  expect(scene('fuel', options).data).not.toHaveProperty('byProject')
  expect(scene('fuel', reveal).data.byProject).toContainEqual(expect.objectContaining({ label: project }))
  expect(scene('fuel', reveal).data.byModel).toHaveLength(2)
  expect(scene('explored', options).data.topics).toEqual([{ label: 'Frontend', count: 42 }])
  expect(scene('explored', options).coverageNote).toMatch(/this machine/)
  expect(scene('explored', reveal).data.topics).toEqual([{ label: topic, count: 42 }])
  expect(scene('bigOne', reveal).data.longestSession).toHaveProperty('project', project)
  expect(JSON.stringify(buildViewModel(y, { ...reveal, hiddenProjects: [project] }))).not.toContain(project)
})
