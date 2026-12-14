import { commonWord } from './common-words.js'
import { copy, fallbackTitle, interpolate, number, rapidKicker, rapidLines } from './copy.js'
import { canonicalStat, statValues, transcriptCoverage, growthDays } from './stat-values.js'
import { guardContext, guardPublic, mentions } from './public-guard.js'
import type { Stats, Tiered, ToolCategory } from './types.js'
import type { Yearbook } from './yearbook.js'

export type ViewMode = 'public' | 'reveal'
export interface ViewOptions {
  mode: ViewMode
  showCost: boolean
  hiddenProjects: string[]
  hiddenTopics: string[]
}
export type SceneId = 'cover' | 'showingUp' | 'rhythm' | 'eras' | 'built' | 'bigOne'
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

interface Hosting {
  noCost: boolean
  privateTerms: string[]
  onWording?: () => void
}

export function buildViewModel(y: Yearbook, o: ViewOptions, hosting?: Hosting): SceneVM[] {
  const { meta, stats: s, enrichment: e } = y
  const reveal = o.mode === 'reveal'
  const hidden = [...o.hiddenProjects, ...o.hiddenTopics]
  if (reveal) {
    for (const t of e?.topics ?? []) {
      if (mentions(t.label, o.hiddenTopics)) hidden.push(...t.match)
    }
  }
  const ctx = guardContext(s, e, hidden)
  if (hosting) {
    ctx.extraTerms.push(...hosting.privateTerms)
    ctx.noCost = hosting.noCost
  }
  const visible = (text: string) => !mentions(text, hidden)
  const safe = (text: string) => reveal ? visible(text) : guardPublic(text, ctx).ok
  const coverage = { ...s.coverage, ...meta.coverage }
  const transcript = transcriptCoverage(coverage)
  const note = transcript.since > meta.year + '-01-31' && transcript.until >= transcript.since
    ? copy.coverage(transcript.since, transcript.until, coverage['claude-code']?.transcriptFrom === transcript.since)
    : undefined
  const full = transcript.available
  const values = statValues(s, coverage)
  const scenes: SceneVM[] = []

  // Only fixed copy, identifiers, formatted dates and numbers go straight into add.
  // Check enrichment at its point of use, recording rejected slots for this scene.
  function untrusted(guarded: string[], slot: string, text: string, fallback: string) {
    if (text.trim() && safe(text)) {
      hosting?.onWording?.()
      return text
    }
    guarded.push(slot)
    return fallback
  }

  // Empty public copy means apply already selected the trusted viewer template.
  function tierLine(guarded: string[], slot: string, tier: Tiered | undefined, fallback: string, stat?: string) {
    const line = tier?.[o.mode]
    return line ? untrusted(guarded, slot, interpolate(line, values, stat), fallback) : fallback
  }

  function add(id: SceneId, texts: SceneVM['texts'], data: SceneVM['data'], usesTranscript = false, guarded?: string[]) {
    const vm: SceneVM = { id, mode: o.mode, texts: { heading: copy[id], ...texts }, data }
    if (usesTranscript && note) vm.coverageNote = note
    if (id === 'topTopics' && meta.machines > 1 && e?.topics.some(t => t.count))
      vm.coverageNote = copy.localTopics
    if (!hosting && guarded?.length) vm.data.guarded = guarded
    scenes.push(vm)
    return vm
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

  const usageOnly = !s.prompts && !s.sessions
  const toolLabel = usageOnly && !s.agentRuns ? 'Cached tool calls' : 'Tool calls'
  const usage = s.agentRuns ? number(s.agentRuns) + (s.agentRuns === 1 ? ' agent run' : ' agent runs')
    : s.tokens.total ? copy.tokens(s.tokens.total) + ' from cached totals'
    : s.toolCalls ? number(s.toolCalls) + (s.toolCalls === 1 ? ' cached tool call' : ' cached tool calls')
    : copy.commits(s.commits.count)
  add('cover', { year, ...(usageOnly ? { usage } : { sessions }) }, hosting ? { daily: s.daily } : { ...fingerprint, sessions: s.sessions })
  if (s.activeDays) {
    const { from, to } = s.longestStreak
    add('showingUp', { days, streak, ...hours }, hosting ? { daily: s.daily } : {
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
        ...(!hosting && { from, to }), start: first / length, end: end / length, rate: total / (end - first),
        range: a === b ? a : a + '–' + b,
        label: untrusted(guarded, `eras:${i}:label`, interpolate(label[o.mode], values), copy.era(i)),
      }]
    })
    if (eras.length) add('eras', {}, { eras, months: s.months }, false, guarded)
  }

  const cli = meta.sources.some(source => source === 'claude-code' || source === 'codex')
  const projects = s.projects.filter(p => visible(p.label)
    && (p.commits > 0 || cli && (p.prompts > 0 || (p.cliSessions ?? p.sessions) > 0)))
  const commits = projects.reduce((total, p) => total + (p.commits || 0), 0)
  const busiest = projects.reduce((peak, p) => Math.max(peak, p.activeDays), 0)
  const activity = reveal ? 'Busiest project: ' + copy.days(busiest) : days + ' across ' + copy.projects(projects.length)
  const bars = full ? toolBars(s) : []
  if (projects.length) {
    add('built', {
      projects: copy.projects(projects.length), activity, ...(commits && { commits: copy.commits(commits) }),
    }, {
      projectCount: projects.length, ...(!hosting && { commits, categories: bars }),
      ...(reveal && { projects: projects.slice(0, 3).map(({ label, sessions, prompts, commits, activeDays, peakHour, added, deleted }) =>
        ({ label, sessions, prompts, commits, activeDays, peakHour, added, deleted })) }),
    }, bars.length > 0)
  }
  if (reveal && projects.length) add('topProjects', { projects: copy.projects(projects.length), activity }, {
    rows: ranked(projects.map(p => ({ label: p.label, value: p.activeDays, commits: p.commits }))),
    projectCount: projects.length, commits,
  })
  if (e?.topics.length) {
    const guarded: string[] = []
    const specific = e.topics.filter(t => t.count !== 0 && (!hosting || t.count !== undefined) && (!reveal || visible(t.label)))
      .map((t, i) => ({
        label: reveal ? t.label : untrusted(guarded, `topics:${i}:label`, t.category, copy.category), count: t.count,
      }))
    const totals = new Map<string, number>()
    for (const { label, count } of specific) {
      if (count === undefined) continue
      const union = !reveal && e?.categoryCounts && Object.hasOwn(e.categoryCounts, label)
        ? e.categoryCounts[label] : count
      // Legacy books have no session union. Use the largest known count as a lower bound.
      totals.set(label, Math.max(totals.get(label) ?? 0, union))
    }
    const rows = ranked(Array.from(totals, ([label, value]) => ({ label, value })))
    if (rows.length) add('topTopics', {}, { rows }, false, guarded)
  }

  const big = s.biggestDay
  const longest = s.longestSession
  if (big.date) {
    const guarded: string[] = []
    const biggest = copy.biggest(big)
    const repeatsBiggest = /\{biggestDay(?:\.prompts)?\}/.test(e?.bigOne?.[o.mode] ?? '')
    const line = e?.bigOne && !(hosting && repeatsBiggest) ? tierLine(guarded, 'line', e.bigOne, biggest) : undefined
    add('bigOne', {
      biggest, ...(longest.minutes > 0 && { session: copy.session(longest.minutes, reveal && longest.lowerBound) }),
      ...(line && (!hosting || line !== biggest) && { line }),
    }, {
      ...(!hosting && { repeatsBiggest }),
      ...((!hosting || !longest.minutes) && { daily: s.daily }),
      biggestDay: hosting ? { date: big.date } : { date: big.date, prompts: big.prompts, ...(full && { activeMinutes: big.activeMinutes }) },
      ...(longest.minutes > 0 && { longestSession: {
        minutes: longest.minutes, prompts: longest.prompts,
        ...(!hosting && longest.lowerBound && { lowerBound: true }),
        ...(longest.start && { start: longest.start }),
        ...(longest.activity && { activity: longest.activity }),
        ...(longest.elapsedMinutes !== undefined && { elapsedMinutes: longest.elapsedMinutes }),
        ...(reveal && longest.project && visible(longest.project) && { project: longest.project }),
      } }),
    }, false, guarded)
  }

  const rapidGuarded: string[] = []
  const templates = rapidLines(s, full)
  const facts = e?.rapidFire.slice(0, 6) ?? []
  // Keep the burst distinct from Showing up, The big one and Fuel.
  const used = new Set(['activeDays', 'biggestDay', 'tokens.total', 'longestSession.minutes'])
  const kickers: string[] = []
  const lines: string[] = []
  for (let i = 0; i < Math.max(4, facts.length); i++) {
    const fact = facts[i]
    const stat = fact && canonicalStat(fact.stat).replace(/\.(days|prompts)$/, '')
    const eligible = fact && values.get(fact.stat) && !used.has(stat)
    const line = hosting && !eligible ? '' : tierLine(rapidGuarded, 'lines:' + i, fact?.line, '', fact?.stat)
    const selected = line && eligible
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
  if (s.prompts && (sources.length || models.length))
    add('crew', {}, hosting ? {
      sources: sources.map(({ source, share, prompts }) => ({ source, share, prompts })),
      models: models.map(({ name }) => ({ name })),
    } : { sources, models })
  const families = ranked(crewModels(s, false, visible).flatMap(m =>
    m.messages ? [{ label: m.name, value: m.messages }] : []))
  if (families.length) add('topModels', {}, {
    rows: families,
    shares: sources.filter(s => s.prompts).map(s => ({ label: copy.share(s.source, s.share), value: s.share })),
  })
  if (s.tokens.total) {
    // A hidden name or a project below the display cut still has attribution.
    const linked = Object.values(s.cost.byProject).reduce((sum, usd) => sum + usd, 0)
    const descending = (a: { costUsd: number }, b: { costUsd: number }) => b.costUsd - a.costUsd
    const estimated = new Set(s.projects.filter(p => p.costEstimated).map(p => p.label))
    // Ignore floating-point drift, but keep real sub-cent daily usage.
    const unlinkedUsd = s.cost.usd - linked
    const tolerance = 1e-9 * Math.max(1, s.cost.usd)
    const fuel = add('fuel', { tokens: copy.tokens(s.tokens.total), ...price }, hosting ? {} : {
      tokens: s.tokens.total,
      ...(cost && { costUsd: s.cost.usd, asOf: s.cost.asOf }),
      ...(cost && reveal && {
        byProject: Object.entries(s.cost.byProject).filter(([label, usd]) => usd > 0 && visible(label))
          .map(([label, costUsd]) => ({ label, costUsd, costEstimated: estimated.has(label) })).sort(descending),
        ...(unlinkedUsd > tolerance && { unlinkedUsd }),
        byModel: Object.entries(s.cost.byModel).filter(([name]) => visible(name)).map(([name, costUsd]) => ({ name, costUsd })).sort(descending),
        unpriced: s.cost.unpriced.filter(visible),
      }),
    })
    if (cost && reveal) {
      const notes = []
      if (estimated.size) notes.push(copy.projectEstimate)
      if (unlinkedUsd > s.cost.usd * .1 + tolerance) notes.push(copy.projectCoverage)
      if (notes.length) fuel.coverageNote = notes.join('\n')
    }
  }
  const moves = ranked(bars.filter(b => b.label !== 'other').map(b => ({ label: copy.moveLabel(b.label), value: b.count })))
  if (moves.length) add('topMoves', {}, { rows: moves }, true)
  const { sessionMinutes, autonomy, interruptsPerSession } = s.growth
  const comparison = ({ early, late }: typeof sessionMinutes) => ({ early, late })
  if (transcript.comparable && [sessionMinutes, autonomy, interruptsPerSession].some(m => m.early || m.late)) {
    const guarded: string[] = []
    const fallback = copy.growthLine(s)
    const line = tierLine(guarded, 'line', e?.growth, fallback)
    const format = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    const from = Date.parse(transcript.since), to = Date.parse(transcript.until)
    const offset = (growthDays - 1) * 86400000
    const span = format.format(from) + '–' + format.format(from + offset) + ' vs. ' + format.format(to - offset) + '–' + format.format(to)
    add('growth', { line, span }, {
      sessionMinutes: comparison(sessionMinutes), autonomy: comparison(autonomy),
      interruptsPerSession: comparison(interruptsPerSession),
    }, true, guarded)
  }
  const badges = s.badges.filter(b => full || !['longHaul', 'toolbox'].includes(b.id))
    .map(({ id, name, tier, value }) => hosting ? { id, name } : { id, name, tier, value })
  if (badges.length) add('badges', {}, { badges }, badges.some(b => ['longHaul', 'toolbox'].includes(b.id)))
  const titleGuarded: string[] = []
  if (s.hours.some(Boolean)) add('title', {
    title: title(titleGuarded),
    why: tierLine(titleGuarded, 'why', e?.title?.why, copy.why(s)),
    ...(!hosting && e?.title?.emoji && { emoji: untrusted(titleGuarded, 'emoji', e.title.emoji, copy.emoji) }),
  }, hosting ? {} : { hours: s.hours, daily: s.daily }, false, titleGuarded)
  const panels = usageOnly ? [
    ...(s.agentRuns ? [['Agent runs', number(s.agentRuns)]] : []),
    ...(s.toolCalls ? [[toolLabel, number(s.toolCalls)]] : []),
    ...(s.commits.count ? [['Commits', number(s.commits.count)]] : []),
  ] : [
    ['Active days', number(s.activeDays)], ['Longest streak', number(s.longestStreak.days) + (s.longestStreak.days === 1 ? ' day' : ' days')],
    full && s.activeHours ? ['Active hours', s.activeHours < .5 ? '< 1' : '≈ ' + number(Math.round(s.activeHours))] : ['Sessions', number(s.sessions)],
    families.length ? ['Top model', families[0].label] : ['Prompts', number(s.prompts)],
    groups[0].rows.length ? ['Top month', groups[0].rows[0].label] : ['Commits', number(s.commits.count)],
    ...(moves.length ? [['Top move', moves[0].label]] : []),
    ['Badges', number(badges.length)],
  ]
  if (s.tokens.total) panels.push(['Tokens', number(s.tokens.total)])
  if (cost) panels.push(['API list prices', '≈ ' + copy.price(s.cost.usd)])
  const textures: Record<string, number[]> = {
    'Active days': s.daily,
    'Longest streak': [s.longestStreak.days],
    'Active hours': s.hours,
    Sessions: sources.map(source => source.sessions),
    'Top model': families.map(row => row.value),
    Prompts: s.daily,
    'Top month': s.months,
    Commits: [s.commits.count],
    'Top move': moves.map(row => row.value),
    Badges: [badges.length],
    'Agent runs': [s.agentRuns],
    [toolLabel]: [s.toolCalls],
    Tokens: [s.tokens.input, s.tokens.output, s.tokens.cacheRead, s.tokens.cacheWrite],
    ...(cost && { 'API list prices': Object.values(s.cost.bySource) }),
  }
  if (hosting && cost) {
    // Inactive legacy counters can contain arbitrary keys. Export only numeric values.
    textures['API list prices'] = textures['API list prices'].map(value => typeof value === 'number' ? value : 0)
  }
  const summaryGuarded: string[] = []
  add('summary', {
    year, title: title(summaryGuarded), ...(!hosting && { ...(usageOnly ? { usage } : { days, streak, sessions }), ...hours }), ...price,
  }, hosting ? {
    daily: s.daily, panels, sunHour: s.peakHours[0],
    textures: Object.fromEntries(panels.map(([label]) => [label, textures[label]])),
  } : {
    ...fingerprint, panels, textures, sunHour: s.peakHours[0], activeDays: s.activeDays, sessions: s.sessions, prompts: s.prompts,
    ...(cost && { costUsd: s.cost.usd }),
  }, full, summaryGuarded)
  return scenes
}

const hostedOptions: ViewOptions = { mode: 'public', hiddenProjects: [], hiddenTopics: [], showCost: false }

function hasActivity({ stats }: Yearbook) {
  return stats.sessions || stats.prompts || stats.commits.count
}

function identityParts(identity: string) {
  const parts = identity.includes('@') ? [identity.split('@')[0]] : identity.normalize('NFC').split(/[^\p{L}\p{M}\p{N}]+/u)
  return parts.filter(part => [...part].length >= 4 && !commonWord(part))
}

// The guard compacts separators, but month names and date order still vary.
function pricingDates(asOf: string) {
  if (!asOf) return []
  const [year, month, day] = asOf.split('-')
  const long = new Date(asOf).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' })
  const months = [month, String(+month), copy.months[+month - 1], long]
  const n = +day, suffix = n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'
  const days = [day, String(n), n + suffix, day + suffix]
  return [asOf, ...months.flatMap(m => days.flatMap(d => [m + d + year, d + m + year, year + m + d]))]
}

function hostingTerms(stats: Stats, identities: string[], noCost: boolean) {
  const { byModel, unpriced, asOf } = stats.cost
  return [...new Set([
    ...identities, ...identities.flatMap(identityParts),
    ...stats.models.map(m => m.name), ...Object.keys(byModel), ...unpriced,
    ...(noCost ? pricingDates(asOf) : []),
  ])]
}

// Reuse the scene selection and interpolation rules before requiring Git.
export function hasPublicWording(book: Yearbook, noCost = false) {
  if (!book.enrichment || !hasActivity(book)) return false
  let found = false
  buildViewModel(book, hostedOptions, {
    noCost, privateTerms: hostingTerms(book.stats, [], noCost),
    onWording: () => { found = true },
  })
  return found
}

// Resolve guarded wording while project labels and topic matches are still available.
export function publicPayload(book: Yearbook, identities: string[], noCost = false) {
  const { meta, stats } = book
  const base = { kind: 'yearwoven.public' as const, meta: { year: meta.year, overlap: meta.overlap } }
  if (!hasActivity(book)) return { ...base, scenes: [] }
  const { input, output, cacheRead, cacheWrite } = stats.tokens
  const { usd, asOf } = stats.cost
  const privateTerms = hostingTerms(stats, identities, noCost)
  const models = (showCost: boolean) => buildViewModel(book, { ...hostedOptions, showCost }, { noCost, privateTerms })
  const cost = !noCost && usd > 0
  const scenes = models(cost)
  const rankedModels = scenes.some(vm => vm.id === 'topModels')
  return {
    ...base,
    stats: { peakHours: stats.peakHours, tokens: { input, output, cacheRead, cacheWrite }, ...(cost && { cost: { asOf } }) },
    scenes: scenes.filter(vm => vm.id !== 'crew' || !rankedModels),
    // Only Fuel and Summary change when Show cost is unchecked.
    ...(cost && { withoutCost: models(false).filter(vm => vm.id === 'fuel' || vm.id === 'summary') }),
  }
}

export type PublicPayload = ReturnType<typeof publicPayload>
