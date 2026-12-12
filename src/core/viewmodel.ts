import { copy, fallbackTitle, number, rapidKicker, rapidLines } from './copy.js'
import { phraseKeys } from './phrases.js'
import { guardPublic, mentions } from './public-guard.js'
import type { Stats, ToolCategory } from './types.js'
import type { Yearbook } from './yearbook.js'

export type ViewMode = 'public' | 'reveal'
export interface ViewOptions {
  mode: ViewMode
  showCost: boolean
  hiddenProjects: string[]
  hiddenTopics: string[]
}
export type SceneId = 'cover' | 'showingUp' | 'rhythm' | 'eras' | 'built' | 'explored' | 'bigOne'
  | 'rapidFire' | 'crew' | 'fuel' | 'growth' | 'badges' | 'title' | 'summary'
export interface SceneVM {
  id: SceneId
  mode: ViewMode
  texts: Record<string, string>
  data: Record<string, unknown>
  coverageNote?: string
}

function transcriptCoverage({ meta, stats }: Yearbook) {
  let since = ''
  for (const source of meta.sources) {
    if (source !== 'claude-code' && source !== 'codex') continue
    const c = meta.coverage[source] ?? stats.coverage[source]
    if (!c?.transcriptFrom) continue
    const days = (Date.parse(c.to) - Date.parse(c.transcriptFrom)) / 86400000 + 1
    if (days < 30) return { available: false }
    if (c.transcriptFrom > since) since = c.transcriptFrom
  }
  return { available: true, note: since > `${meta.year}-01-31` ? copy.since(since) : undefined }
}

function statValues(s: Stats, transcripts: boolean) {
  const values = new Map<string, number>([
    ['prompts', s.prompts], ['sessions', s.sessions], ['activeDays', s.activeDays],
    ['longestStreak.days', s.longestStreak.days], ['longestStreak', s.longestStreak.days],
    ['biggestDay.prompts', s.biggestDay.prompts], ['biggestDay', s.biggestDay.prompts],
    ['commits', s.commits.count], ['commits.count', s.commits.count], ['tokens.total', s.tokens.total],
  ])
  if (transcripts) {
    values.set('interrupts', s.interrupts)
    values.set('tools', s.toolCalls)
    values.set('toolCalls', s.toolCalls)
    values.set('activeHours', s.activeHours)
    values.set('longestSession.minutes', s.longestSession.minutes)
  }
  for (const key of phraseKeys) {
    const count = s.phrases[key]
    values.set(key, count)
    values.set('phrases.' + key, count)
  }
  return values
}

// An empty result goes through the same recorded fallback as a rejected public string.
function interpolate(line: string, values: Map<string, number>, stat?: string) {
  if (/\p{N}/u.test(line)) return ''
  let used = false
  let valid = true
  const text = line.replace(/\{([^{}]+)\}/g, (_, key: string) => {
    const name = key === 'stat' && stat ? stat : key
    const value = values.get(name)
    if (value === undefined || (stat !== undefined && stat !== name)) {
      valid = false
      return ''
    }
    used = true
    return number(value)
  })
  return valid && (stat === undefined || used) && !/[{}]/.test(text) ? text : ''
}

function toolBars(s: Stats) {
  const categories: ToolCategory[] = ['edit', 'read', 'search', 'shell', 'web', 'agent', 'other']
  const mcp = s.mcpToolCalls ?? 0
  const bars = categories.map(label => ({
    label: String(label), count: s.toolCategories[label] - (label === 'other' ? mcp : 0),
  }))
  if (mcp) bars.push({ label: copy.mcp, count: mcp })
  return bars.filter(bar => bar.count > 0).sort((a, b) => b.count - a.count)
}

function crewModels(s: Stats, reveal: boolean, visible: (name: string) => boolean) {
  const rows = new Map<string, { name: string; messages: number; tokens: number }>()
  for (const model of s.models) {
    if (reveal && !visible(model.name)) continue
    const name = reveal ? model.name : copy.model(model.family)
    const row = rows.get(name) ?? { name, messages: 0, tokens: 0 }
    const { input, output, cacheRead, cacheWrite } = model.tokens
    row.messages += model.messages
    row.tokens += input + output + cacheRead + cacheWrite
    rows.set(name, row)
  }
  return [...rows.values()]
}

export function buildViewModel(y: Yearbook, o: ViewOptions): SceneVM[] {
  const { meta, stats: s, enrichment: e } = y
  const reveal = o.mode === 'reveal'
  const hidden = [...o.hiddenProjects, ...o.hiddenTopics]
  for (const t of e?.topics ?? []) {
    if (mentions(t.label, o.hiddenTopics)) hidden.push(...t.match)
  }
  const ctx = {
    projectLabels: [...new Set([
      ...s.projects.map(p => p.label), ...Object.keys(s.cost.byProject), s.longestSession.project ?? '',
    ])],
    extraTerms: [...hidden, ...(e?.topics.flatMap(t => [t.label, ...t.match]) ?? [])],
  }
  const visible = (text: string) => !mentions(text, hidden)
  const safe = (text: string) => reveal ? visible(text) : guardPublic(text, ctx).ok
  const transcript = transcriptCoverage(y)
  const full = transcript.available
  const values = statValues(s, full)
  const scenes: SceneVM[] = []

  // Only fixed copy, identifiers, formatted dates and numbers go straight into add.
  // Check enrichment at its point of use, recording rejected slots for this scene.
  function untrusted(guarded: string[], slot: string, text: string, fallback: string) {
    if (text.trim() && safe(text)) return text
    guarded.push(slot)
    return fallback
  }

  function add(id: SceneId, texts: SceneVM['texts'], data: SceneVM['data'], usesTranscript = false, guarded?: string[]) {
    const vm: SceneVM = { id, mode: o.mode, texts: { heading: copy[id], ...texts }, data }
    if (usesTranscript && transcript.note) vm.coverageNote = transcript.note
    if (id === 'explored' && meta.machines > 1 && e?.topics.some(t => t.count !== undefined))
      vm.coverageNote = copy.localTopics
    if (guarded?.length) vm.data.guarded = guarded
    scenes.push(vm)
  }

  const year = copy.year(meta.year)
  const sessions = copy.sessions(s.sessions)
  const days = copy.days(s.activeDays)
  const streak = copy.streak(s.longestStreak.days)
  const hours: SceneVM['texts'] = {}
  if (full && s.activeHours) hours.hours = copy.hours(s.activeHours)
  const cost = o.showCost && s.cost.usd > 0
  const price: SceneVM['texts'] = {}
  if (cost) price.cost = copy.cost(s.cost)
  const title = (guarded: string[]) => e?.title
    ? untrusted(guarded, 'title', interpolate(e.title.text, values), fallbackTitle(s))
    : fallbackTitle(s)
  const fingerprint = { year: meta.year, daily: s.daily, months: s.months }

  add('cover', { year, sessions }, { ...fingerprint, sessions: s.sessions })
  if (s.activeDays) {
    const { from, to } = s.longestStreak
    add('showingUp', { days, streak, ...hours }, {
      daily: s.daily, activeDays: s.activeDays, longestStreak: { from, to, days: s.longestStreak.days },
      ...(full && { activeHours: s.activeHours }),
    }, full)
  }
  if (s.hours.some(Boolean))
    add('rhythm', { peak: copy.peak(s.peakHours) }, { hours: s.hours, peakHours: s.peakHours })
  if (e?.eras.length) {
    const guarded: string[] = []
    const eras = e.eras.map(({ from, to, label }, i) => ({
      from, to, label: untrusted(guarded, `eras:${i}:label`, interpolate(label[o.mode], values), copy.era(i)),
    }))
    add('eras', {}, { eras, daily: s.daily }, false, guarded)
  }

  const cli = meta.sources.some(source => source === 'claude-code' || source === 'codex')
  const projects = s.projects.filter(p => p.commits > 0 || (cli && (p.cliSessions ?? p.sessions) > 0))
  const shown = reveal ? projects.filter(p => visible(p.label)) : []
  if (projects.length) {
    const bars = full ? toolBars(s) : []
    add('built', {
      projects: copy.projects(projects.length), ...(s.commits.count && { commits: copy.commits(s.commits.count) }),
    }, {
      projectCount: projects.length, commits: s.commits.count, categories: bars,
      ...(reveal && { projects: shown.slice(0, 3).map(({ label, sessions, prompts, commits, activeDays, peakHour, added, deleted }) =>
        ({ label, sessions, prompts, commits, activeDays, peakHour, added, deleted })) }),
    }, bars.length > 0)
  }
  const web = meta.sources.filter(source => source === 'claude-web' || source === 'chatgpt')
  if (web.length) {
    const guarded: string[] = []
    const topics = (e?.topics ?? []).filter(t => !reveal || visible(t.label))
      .map((t, i) => ({
        label: reveal ? t.label : untrusted(guarded, `topics:${i}:label`, t.category, copy.category), count: t.count,
      }))
    const count = web.reduce((sum, source) => sum + s.bySource[source].sessions, 0)
    add('explored', { sessions: copy.sessions(count) }, { sessions: count, topics }, false, guarded)
  }

  const big = s.biggestDay
  const longest = s.longestSession
  if (big.date) {
    const guarded: string[] = []
    const biggest = copy.biggest(big)
    add('bigOne', {
      biggest, ...(full && longest.minutes > 0 && { session: copy.session(longest.minutes) }),
      ...(e?.bigOne && { line: untrusted(guarded, 'line', interpolate(e.bigOne[o.mode], values), biggest) }),
    }, {
      daily: s.daily, biggestDay: { date: big.date, prompts: big.prompts, ...(full && { activeMinutes: big.activeMinutes }) },
      ...(full && longest.minutes > 0 && { longestSession: {
        minutes: longest.minutes, prompts: longest.prompts,
        ...(reveal && longest.project && visible(longest.project) && { project: longest.project }),
      } }),
    }, full, guarded)
  }

  const rapidGuarded: string[] = []
  const templates = rapidLines(s, full)
  const facts = e?.rapidFire.slice(0, 6) ?? []
  // Keep the burst distinct from Showing up, The big one and Fuel.
  const used = new Set(['activeDays', 'biggestDay', 'tokens.total'])
  if (web.length === meta.sources.length && !e?.topics.length) used.add('sessions')
  const kickers: string[] = []
  const lines = Array.from({ length: Math.max(4, facts.length) }, (_, i) => {
    const fact = facts[i]
    const stat = fact?.stat.replace(/^phrases\./, '').replace(/\.(days|prompts|count)$/, '')
      .replace(/^tools$/, 'toolCalls')
    const line = fact ? untrusted(rapidGuarded, 'lines:' + i, interpolate(fact.line[o.mode], values, fact.stat), '') : ''
    // Seven year-wide templates cover six slots even with sessions excluded.
    const selected = line && !used.has(stat) ? { stat, line } : templates.find(t => !used.has(t.stat))!
    used.add(selected.stat)
    kickers.push(rapidKicker(selected.stat))
    return selected.line
  })
  add('rapidFire', {}, { lines, kickers }, full, rapidGuarded)

  const models = crewModels(s, reveal, visible)
  const sources = meta.sources.map(source => {
    const { sessions, share, prompts } = s.bySource[source]
    return { source, sessions, share, prompts }
  })
  if (sources.length || models.length)
    add('crew', {}, { sources, models })
  if (s.tokens.total) {
    add('fuel', { tokens: copy.tokens(s.tokens.total), ...price }, {
      tokens: s.tokens.total,
      ...(cost && { costUsd: s.cost.usd, asOf: s.cost.asOf }),
      ...(cost && reveal && {
        byProject: shown.map(p => ({ label: p.label, costUsd: p.costUsd })),
        byModel: Object.entries(s.cost.byModel).filter(([name]) => visible(name)).map(([name, costUsd]) => ({ name, costUsd })),
        unpriced: s.cost.unpriced.filter(visible),
      }),
    })
  }
  const { sessionMinutes, autonomy, interruptsPerSession } = s.growth
  const comparison = ({ early, late }: typeof sessionMinutes) => ({ early, late })
  if (full && [sessionMinutes, autonomy, interruptsPerSession].some(m => m.early || m.late)) {
    const guarded: string[] = []
    const fallback = copy.growthLine(s)
    const line = e?.growth ? untrusted(guarded, 'line', interpolate(e.growth[o.mode], values), fallback) : fallback
    add('growth', { line }, {
      sessionMinutes: comparison(sessionMinutes), autonomy: comparison(autonomy),
      interruptsPerSession: comparison(interruptsPerSession),
    }, true, guarded)
  }
  const badges = s.badges.filter(b => full || !['longHaul', 'toolbox'].includes(b.id))
    .map(({ id, name, tier, value }) => ({ id, name, tier, value }))
  if (badges.length) add('badges', {}, { badges }, badges.some(b => ['longHaul', 'toolbox'].includes(b.id)))
  const titleGuarded: string[] = []
  add('title', {
    title: title(titleGuarded),
    why: e?.title ? untrusted(titleGuarded, 'why', interpolate(e.title.why[o.mode], values), copy.why(s)) : copy.why(s),
    ...(e?.title?.emoji && { emoji: untrusted(titleGuarded, 'emoji', e.title.emoji, copy.emoji) }),
  }, { hours: s.hours, daily: s.daily }, false, titleGuarded)
  const summaryGuarded: string[] = []
  add('summary', { year, title: title(summaryGuarded), days, streak, sessions, ...hours, ...price }, {
    ...fingerprint, activeDays: s.activeDays, sessions: s.sessions, prompts: s.prompts,
    ...(cost && { costUsd: s.cost.usd }),
  }, full, summaryGuarded)
  return scenes
}
