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
  | 'yourTop' | 'topMoves' | 'topModels' | 'topProjects' | 'topTopics'
export interface Rank { label: string; value: number; commits?: number }
export interface Group { label: string; rows: Rank[] }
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

function ranked(rows: Rank[], limit = 5) {
  return rows.sort((a, b) => b.value - a.value).slice(0, limit)
}

function times(year: number, stats: Stats): Group[] {
  const weekdays: number[] = Array(7).fill(0)
  const first = new Date(Date.UTC(year, 0)).getUTCDay()
  stats.daily.forEach((value, i) => { weekdays[(first + i) % 7] += value })
  function group(label: string, values: number[], name: (i: number) => string) {
    return { label, rows: ranked(values.flatMap((value, i) => value ? [{ label: name(i), value }] : []), 3) }
  }
  return [
    group('Months', stats.months, i => copy.months[i]),
    group('Weekdays', weekdays, i => copy.weekdays[i]),
    group('Hours', stats.hours, copy.hour),
  ]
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
    if ((id === 'explored' || id === 'topTopics') && meta.machines > 1 && e?.topics.some(t => t.count !== undefined))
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
  const groups = times(meta.year, s)
  if (groups.some(g => g.rows.length)) add('yourTop', {}, { groups: groups.filter(g => g.rows.length) })
  if (e?.eras.length) {
    const guarded: string[] = []
    const start = Date.UTC(meta.year, 0)
    const length = (Date.UTC(meta.year + 1, 0) - start) / 86400000
    const day = (date: string) => (Date.parse(date) - start) / 86400000
    const eras = e.eras.flatMap(({ from, to, label }, i) => {
      const first = day(from), end = day(to) + 1
      if (!(first >= 0 && first < end && end <= length)) return []
      const a = copy.months[new Date(from).getUTCMonth()], b = copy.months[new Date(to).getUTCMonth()]
      const total = s.daily.slice(first, end).reduce((sum, n) => sum + n, 0)
      return [{
        from, to, start: first / length, end: end / length, rate: total / (end - first),
        range: a === b ? a : a + '–' + b,
        label: untrusted(guarded, `eras:${i}:label`, interpolate(label[o.mode], values), copy.era(i)),
      }]
    })
    if (eras.length) add('eras', {}, { eras, months: s.months }, false, guarded)
  }

  const cli = meta.sources.some(source => source === 'claude-code' || source === 'codex')
  const projects = s.projects.filter(p => visible(p.label) && (p.commits > 0 || (cli && (p.cliSessions ?? p.sessions) > 0)))
  const commits = projects.reduce((total, p) => total + (p.commits || 0), 0)
  const busiest = projects.reduce((peak, p) => Math.max(peak, p.activeDays), 0)
  const activity = reveal ? 'Busiest project: ' + copy.days(busiest) : days + ' across ' + copy.projects(projects.length)
  const bars = full ? toolBars(s) : []
  if (projects.length) {
    add('built', {
      projects: copy.projects(projects.length), activity, ...(commits && { commits: copy.commits(commits) }),
    }, {
      projectCount: projects.length, commits, categories: bars,
      ...(reveal && { projects: projects.slice(0, 3).map(({ label, sessions, prompts, commits, activeDays, peakHour, added, deleted }) =>
        ({ label, sessions, prompts, commits, activeDays, peakHour, added, deleted })) }),
    }, bars.length > 0)
  }
  if (reveal && projects.length) add('topProjects', { projects: copy.projects(projects.length), activity }, {
    rows: ranked(projects.map(p => ({ label: p.label, value: p.activeDays, commits: p.commits }))),
    projectCount: projects.length, commits,
  })
  const web = meta.sources.filter(source => source === 'claude-web' || source === 'chatgpt')
  if (web.length || e?.topics.length) {
    const guarded: string[] = []
    const topics = (e?.topics ?? []).filter(t => !reveal || visible(t.label))
      .map((t, i) => ({
        label: reveal ? t.label : untrusted(guarded, `topics:${i}:label`, t.category, copy.category), count: t.count,
      }))
    const count = web.reduce((sum, source) => sum + s.bySource[source].sessions, 0)
    if (web.length) add('explored', { sessions: copy.sessions(count) }, { sessions: count, topics }, false, guarded)
    const totals = new Map<string, number>()
    for (const { label, count } of topics) {
      if (count !== undefined) totals.set(label, (totals.get(label) ?? 0) + count)
    }
    const rows = ranked(Array.from(totals, ([label, value]) => ({ label, value })))
    if (rows.length) add('topTopics', count ? { sessions: copy.sessions(count) } : {}, { rows }, false, guarded)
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
  const used = new Set(['activeDays', 'biggestDay', 'tokens.total', 'longestSession.minutes'])
  if (web.length === meta.sources.length && !e?.topics.length) used.add('sessions')
  const kickers: string[] = []
  const lines: string[] = []
  for (let i = 0; i < Math.max(4, facts.length); i++) {
    const fact = facts[i]
    const stat = fact?.stat.replace(/^phrases\./, '').replace(/\.(days|prompts|count)$/, '')
      .replace(/^tools$/, 'toolCalls')
    const line = fact ? untrusted(rapidGuarded, 'lines:' + i, interpolate(fact.line[o.mode], values, fact.stat), '') : ''
    const selected = line && values.get(fact.stat) && !used.has(stat)
      ? { stat, line } : templates.find(t => !used.has(t.stat))
    if (!selected) continue
    used.add(selected.stat)
    kickers.push(rapidKicker(selected.stat))
    lines.push(selected.line.replace(/\.{2,}$/, '.'))
  }
  if (lines.length) add('rapidFire', {}, { lines, kickers }, full, rapidGuarded)

  const models = crewModels(s, reveal, visible)
  const sources = meta.sources.map(source => {
    const { sessions, share, prompts } = s.bySource[source]
    return { source, sessions, share, prompts }
  })
  if (sources.length || models.length)
    add('crew', {}, { sources, models })
  const families = ranked(crewModels(s, false, visible).flatMap(m =>
    m.messages ? [{ label: m.name, value: m.messages }] : []))
  if (families.length) add('topModels', {}, {
    rows: families,
    shares: sources.filter(s => s.prompts).map(s => ({ label: copy.share(s.source, s.share), value: s.share })),
  })
  if (s.tokens.total) {
    add('fuel', { tokens: copy.tokens(s.tokens.total), ...price }, {
      tokens: s.tokens.total,
      ...(cost && { costUsd: s.cost.usd, asOf: s.cost.asOf }),
      ...(cost && reveal && {
        byProject: projects.map(p => ({ label: p.label, costUsd: p.costUsd })),
        byModel: Object.entries(s.cost.byModel).filter(([name]) => visible(name)).map(([name, costUsd]) => ({ name, costUsd })),
        unpriced: s.cost.unpriced.filter(visible),
      }),
    })
  }
  const moves = ranked(bars.filter(b => b.label !== 'other').map(b => ({ label: copy.moveLabel(b.label), value: b.count })))
  if (moves.length) add('topMoves', {}, { rows: moves }, true)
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
  const panels = [
    ['Active days', number(s.activeDays)], ['Longest streak', number(s.longestStreak.days) + (s.longestStreak.days === 1 ? ' day' : ' days')],
    full && s.activeHours ? ['Active hours', s.activeHours < .5 ? '< 1' : '≈ ' + number(Math.round(s.activeHours))] : ['Sessions', number(s.sessions)],
    families.length ? ['Top model', families[0].label] : ['Prompts', number(s.prompts)],
    groups[0].rows.length ? ['Top month', groups[0].rows[0].label] : ['Commits', number(s.commits.count)],
    ...(moves.length ? [['Top move', moves[0].label]] : []),
    ['Badges', number(badges.length)],
    ...(cost ? [['API list prices', '≈ ' + copy.price(s.cost.usd)]] : []),
  ]
  const summaryGuarded: string[] = []
  add('summary', { year, title: title(summaryGuarded), days, streak, sessions, ...hours, ...price }, {
    ...fingerprint, panels, sunHour: s.peakHours[0], activeDays: s.activeDays, sessions: s.sessions, prompts: s.prompts,
    ...(cost && { costUsd: s.cost.usd }),
  }, full, summaryGuarded)
  return scenes
}
