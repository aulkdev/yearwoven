import { copy, fallbackTitle, number, rapidLines } from './copy.js'
import { phraseKeys } from './phrases.js'
import { guardPublic, mentions } from './public-guard.js'
import type { Stats, Tiered, ToolCategory } from './types.js'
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
  const tier = (line?: Tiered) => line && interpolate(line[o.mode], values)
  const scenes: SceneVM[] = []

  // Only project explicitly selected fields. Walk a fresh copy at the exit so even
  // nested labels, formatted text and the templates themselves must pass the guard.
  function add(id: SceneId, texts: SceneVM['texts'], data: SceneVM['data'], usesTranscript = false,
    fallbacks: Record<string, string> = {}) {
    const guarded: string[] = []
    function check(text: string, slot: string) {
      if (text.trim() && safe(text)) return text
      const tag = safe(slot) ? slot : String(guarded.length)
      guarded.push(safe(tag) ? tag : '')
      const fallback = fallbacks[slot] ?? copy.fallback
      if (safe(fallback)) return fallback
      return safe(copy.fallback) ? copy.fallback : ''
    }
    function walk(value: unknown, path: string): unknown {
      if (typeof value === 'string') return check(value, path)
      if (Array.isArray(value)) return value.map((v, i) => walk(v, path + ':' + i))
      if (value && typeof value === 'object')
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, path + ':' + k)]))
      return value
    }
    const vm: SceneVM = {
      id, mode: o.mode,
      texts: Object.fromEntries(Object.entries({ heading: copy[id], ...texts }).map(([k, v]) => [k, check(v, k)])),
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, walk(v, k)])),
    }
    if (usesTranscript && transcript.note) vm.coverageNote = check(transcript.note, 'coverageNote')
    if (id === 'explored' && meta.machines > 1 && e?.topics.some(t => t.count !== undefined))
      vm.coverageNote = check(copy.localTopics, 'coverageNote')
    if (guarded.length) vm.data.guarded = guarded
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
  const title = e?.title ? interpolate(e.title.text, values) : fallbackTitle(s)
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
    const eras = e.eras.map(({ from, to, label }) => ({ from, to, label: tier(label) }))
    add('eras', {}, { eras, daily: s.daily }, false,
      Object.fromEntries(eras.map((_, i) => [`eras:${i}:label`, copy.era(i)])))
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
    const topics = (e?.topics ?? []).filter(t => !reveal || visible(t.label))
      .map(t => ({ label: reveal ? t.label : t.category, count: t.count }))
    const count = web.reduce((sum, source) => sum + s.bySource[source].sessions, 0)
    add('explored', { sessions: copy.sessions(count) }, { sessions: count, topics }, false,
      Object.fromEntries(topics.map((_, i) => [`topics:${i}:label`, copy.category])))
  }

  const big = s.biggestDay
  const longest = s.longestSession
  if (big.date) {
    const biggest = copy.biggest(big)
    add('bigOne', {
      biggest, ...(full && longest.minutes > 0 && { session: copy.session(longest.minutes) }),
      ...(e?.bigOne && { line: interpolate(e.bigOne[o.mode], values) }),
    }, {
      daily: s.daily, biggestDay: { date: big.date, prompts: big.prompts, ...(full && { activeMinutes: big.activeMinutes }) },
      ...(full && longest.minutes > 0 && { longestSession: {
        minutes: longest.minutes, prompts: longest.prompts,
        ...(reveal && longest.project && visible(longest.project) && { project: longest.project }),
      } }),
    }, full, { line: biggest })
  }

  const templates = rapidLines(s, full)
  const facts = e?.rapidFire.slice(0, 6) ?? []
  const lines = Array.from({ length: Math.max(4, facts.length) }, (_, i) => {
    const fact = facts[i]
    return fact ? interpolate(fact.line[o.mode], values, fact.stat) : templates[i % templates.length]
  })
  add('rapidFire', {}, { lines }, full,
    Object.fromEntries(lines.map((_, i) => ['lines:' + i, templates[i % templates.length]])))

  const models = s.models.map(({ name, messages, tokens }) => ({
    name, messages, tokens: tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite,
  }))
  const sources = meta.sources.map(source => {
    const { sessions, share, prompts } = s.bySource[source]
    return { source, sessions, share, prompts }
  })
  if (sources.length || models.length)
    add('crew', {}, { sources, models }, false,
      Object.fromEntries(models.map((_, i) => [`models:${i}:name`, copy.model])))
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
    const fallback = copy.growthLine(s)
    add('growth', { line: tier(e?.growth) ?? fallback }, {
      sessionMinutes: comparison(sessionMinutes), autonomy: comparison(autonomy),
      interruptsPerSession: comparison(interruptsPerSession),
    }, true, { line: fallback })
  }
  const badges = s.badges.filter(b => full || !['longHaul', 'toolbox'].includes(b.id))
    .map(({ id, name, tier, value }) => ({ id, name, tier, value }))
  if (badges.length) add('badges', {}, { badges }, badges.some(b => ['longHaul', 'toolbox'].includes(b.id)))
  add('title', {
    title, why: tier(e?.title?.why) ?? copy.why(s), ...(e?.title?.emoji && { emoji: e.title.emoji }),
  }, { hours: s.hours, daily: s.daily }, false, { title: fallbackTitle(s), why: copy.why(s) })
  add('summary', { year, title, days, streak, sessions, ...hours, ...price }, {
    ...fingerprint, activeDays: s.activeDays, sessions: s.sessions, prompts: s.prompts,
    ...(cost && { costUsd: s.cost.usd }),
  }, full, { title: fallbackTitle(s) })
  return scenes
}
