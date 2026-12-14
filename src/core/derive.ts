import { computeBadges } from './badges.js'
import { costUsd, priceFor, type PricingTable } from './pricing.js'
import { stretchProject, stretchFromHistory, stretchMinutes, transcriptMinutes } from './session.js'
import { addTokens, emptyTokens } from './stats-builder.js'
import { growthDays, transcriptCoverage } from './stat-values.js'
import { calendar, localClock } from './time.js'
import { sourceIds as sources, type DailyUsage, type RawAggregates, type Stats, type Tokens, type ToolCategory } from './types.js'

const families: [RegExp, string][] = [
  [/^claude-opus/i, 'claude-opus'],
  [/^claude-sonnet/i, 'claude-sonnet'],
  [/^claude-haiku/i, 'claude-haiku'],
  [/^claude-fable/i, 'claude-fable'],
  [/^gpt-.*-sol/i, 'gpt-sol'],
  [/^gpt-.*-astra/i, 'gpt-astra'],
  [/^gpt-/i, 'gpt'],
  [/^o\d/i, 'o'],
]

const categories = new Map<string, ToolCategory>([
  ['Edit', 'edit'], ['Write', 'edit'], ['MultiEdit', 'edit'], ['apply_patch', 'edit'],
  ['Read', 'read'], ['Grep', 'search'], ['Glob', 'search'],
  ['Bash', 'shell'], ['shell', 'shell'], ['exec_command', 'shell'],
  ['WebFetch', 'web'], ['WebSearch', 'web'], ['web_search', 'web'],
  ['Agent', 'agent'], ['Task', 'agent'],
])

function peak(hours: number[], width: number): number {
  const sums = hours.map((value, i) => {
    for (let j = 1; j < width; j++) value += hours[(i + j) % 24]
    return value
  })
  return sums.indexOf(Math.max(...sums))
}

function costs(raw: RawAggregates, table: PricingTable) {
  const cost: Stats['cost'] = {
    usd: 0, asOf: table.asOf, unpriced: [], byModel: Object.create(null),
    byProject: Object.create(null), bySource: { 'claude-code': 0, codex: 0 },
  }
  const prices = new Map(Object.entries(raw.models)
    .filter(([, t]) => t.input || t.output || t.cacheRead || t.cacheWrite)
    .map(([name]) => [name, priceFor(name, table)]))
  function subtotal(models: Record<string, Tokens>) {
    let usd = 0
    for (const [name, tokens] of Object.entries(models)) {
      const price = prices.get(name)
      if (price) usd += costUsd(tokens, price)
    }
    return usd
  }
  for (const [name, price] of prices) {
    if (!price) cost.unpriced.push(name)
    else {
      cost.byModel[name] = costUsd(raw.models[name], price)
      cost.usd += cost.byModel[name]
    }
  }
  for (const source of sources) cost.bySource[source] = subtotal(raw.tokensBySource?.[source] ?? {})
  for (const [label, project] of Object.entries(raw.projects))
    cost.byProject[label] = subtotal(project.tokensByModel)
  // Only divide the remainder, after merging daily counts and pricing each model.
  const estimated = new Set<string>()
  function allocate({ promptsByProject, unlinkedByModel }: DailyUsage) {
    if (!promptsByProject || !unlinkedByModel) return
    const usd = subtotal(unlinkedByModel)
    const total = Object.values(promptsByProject).reduce((sum, count) => sum + count, 0)
    if (!usd || !total) return
    for (const [label, count] of Object.entries(promptsByProject)) {
      if (!count) continue
      cost.byProject[label] += usd * count / total
      estimated.add(label)
    }
  }
  for (const day of Object.values(raw.days)) {
    allocate(day)
    for (const usage of Object.values(day.usageBySource ?? {})) allocate(usage)
  }
  return { cost, estimated }
}

function usage(raw: RawAggregates) {
  const tokens = { ...emptyTokens(), total: 0 }
  const models = Object.entries(raw.models).map(([name, { messages, input, output, cacheRead, cacheWrite }]) => {
    const counts = { input, output, cacheRead, cacheWrite }
    addTokens(tokens, counts)
    const family = families.find(([pattern]) => pattern.test(name))?.[1] ?? 'other'
    return { name, family, tokens: counts, messages }
  })
  tokens.total = tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite
  const toolCategories: Stats['toolCategories'] = {
    edit: 0, read: 0, search: 0, shell: 0, web: 0, agent: 0, other: 0,
  }
  let mcpToolCalls = 0
  for (const [name, count] of Object.entries(raw.tools)) {
    if (name.startsWith('mcp__')) mcpToolCalls += count
    toolCategories[categories.get(name) ?? 'other'] += count
  }
  return { tokens, models, toolCategories, mcpToolCalls }
}

function growth(raw: RawAggregates, dates: string[]): Stats['growth'] {
  const { since, until, comparable } = transcriptCoverage(raw.coverage)
  const span = dates.filter(d => d >= since && d <= until)
  const clock = localClock(raw.timeZone)
  // Compare complete human sessions only, excluding history and background runs.
  function window(days: string[]) {
    let count = 0, measured = 0, minutes = 0, prompts = 0, tools = 0, interrupts = 0
    if (!comparable || span.length < 2 * growthDays) return { count, measured, minutes, prompts, tools, interrupts }
    for (const s of Object.values(raw.sessions)) {
      if (!s.prompts || s.historyOnly || !raw.coverage[s.source]?.transcriptFrom) continue
      if (clock(s.first).date < days[0] || clock(s.last).date > days[days.length - 1]) continue
      count++
      // A missing duration affects only the time average. A measured zero still counts.
      const active = transcriptMinutes(s)
      if (active !== undefined) {
        measured++
        minutes += active
      }
      prompts += s.prompts
      tools += s.tools
      interrupts += s.interrupts ?? 0
    }
    return { count, measured, minutes, prompts, tools, interrupts }
  }
  const early = window(span.slice(0, growthDays))
  const late = window(span.slice(-growthDays))
  function compare(metric: 'minutes' | 'tools' | 'interrupts', denominator: 'count' | 'measured' | 'prompts') {
    if (!early[denominator] || !late[denominator]) return { early: 0, late: 0 }
    return { early: early[metric] / early[denominator], late: late[metric] / late[denominator] }
  }
  return {
    sessionMinutes: compare('minutes', 'measured'), autonomy: compare('tools', 'prompts'),
    interruptsPerSession: compare('interrupts', 'count'),
  }
}

export function countSessions(raw: RawAggregates) {
  const runs = Object.values(raw.sessions)
  const sessions = runs.filter(s => s.prompts > 0).length
  return { sessions, agentRuns: runs.length - sessions }
}

function activity(raw: RawAggregates) {
  const dates = calendar(raw.year)
  const observed = Object.keys(raw.days).sort()
  const coverage = Object.values(raw.coverage)
  const covered = coverage.length
    ? dates.filter(date => coverage.some(c => c.from <= date && date <= c.to))
    : dates.filter(date => date >= observed[0] && date <= observed[observed.length - 1])
  const daily = dates.map(date => raw.days[date]?.prompts ?? 0)
  const months: number[] = Array(12).fill(0)
  let activeDays = 0, midnightDays = 0, prompts = 0, toolCalls = 0, interrupts = 0
  let run = 0, currentStreak = 0
  let longestStreak = { days: 0, from: '', to: '' }
  let totalMinutes = 0
  let biggestDay = { date: '', prompts: 0, activeMinutes: 0 }
  const bySource = Object.fromEntries(sources.map(source =>
    [source, { prompts: 0, sessions: 0, agentRuns: 0, share: 0 }])) as Stats['bySource']

  for (const [i, date] of dates.entries()) {
    const day = raw.days[date]
    if (day) {
      prompts += day.prompts
      toolCalls += day.tools
      interrupts += day.interrupts
      if (day.midnightPrompt) midnightDays++
      for (const source of sources) bySource[source].prompts += day.bySource[source]
      const activeMinutes = BigInt('0x' + day.slots).toString(2).replaceAll('0', '').length * 15
      totalMinutes += activeMinutes
      if (day.prompts > biggestDay.prompts)
        biggestDay = { date, prompts: day.prompts, activeMinutes }
    }
    if (daily[i]) {
      activeDays++
      months[Number(date.slice(5, 7)) - 1] += daily[i]
      run++
      if (run > longestStreak.days)
        longestStreak = { days: run, from: dates[i - run + 1], to: date }
    } else run = 0
    if (date === covered.at(-1)) currentStreak = run
  }

  let longestSession: Stats['longestSession'] | undefined
  for (const session of Object.values(raw.sessions)) {
    const { source, start, activity } = session
    if (session.prompts === 0) {
      bySource[source].agentRuns++
      continue
    }
    bySource[source].sessions++
    // A merged session can span several machines. Use the same recording
    // as its dial, falling back to event timestamps for pre-dial stats.
    const minutes = stretchMinutes(session)
    if (minutes === undefined) continue
    const historyOnly = stretchFromHistory(session)
    const prompts = session.stretchPrompts ?? session.legacyPrompts ?? session.prompts
    const winsTie = longestSession && minutes === longestSession.minutes &&
      (!!longestSession.lowerBound !== !!historyOnly ? !historyOnly : prompts > longestSession.prompts)
    if (!longestSession || minutes > longestSession.minutes || winsTie)
      longestSession = { minutes, prompts, project: stretchProject(session), start, activity, ...(historyOnly && { lowerBound: true }) }
  }
  longestSession ??= { minutes: 0, prompts: 0 }
  longestSession.minutes = Math.min(longestSession.minutes, totalMinutes)
  for (const item of Object.values(bySource)) item.share = prompts ? item.prompts / prompts : 0
  const start = peak(raw.hours, 3)
  const peakHours: [number, number] = [start, (start + 3) % 24]
  return {
    activeHours: Math.round((totalMinutes / 60) * 10) / 10,
    daily, months, activeDays, midnightDays, prompts, toolCalls, interrupts, currentStreak,
    longestStreak, biggestDay, bySource, ...countSessions(raw), longestSession,
    hours: raw.hours, peakHours, growth: growth(raw, dates),
  }
}

export function derive(raw: RawAggregates, pricing: PricingTable): Stats {
  const { cost, estimated } = costs(raw, pricing)
  const commits = { count: 0, added: 0, deleted: 0 }
  const projects = Object.entries(raw.projects).map(([label, p]) => {
    commits.count += p.commitKeys.length
    commits.added += p.added
    commits.deleted += p.deleted
    const sessions = p.sessions.map(key => raw.sessions[key]).filter(s => s?.prompts > 0 && s.project === label)
    return {
      label, sessions: sessions.length,
      cliSessions: sessions.length,
      activeDays: p.days.length, prompts: p.prompts,
      commits: p.commitKeys.length, added: p.added, deleted: p.deleted,
      peakHour: p.hours.some(Boolean) ? peak(p.hours, 1) : null, costUsd: cost.byProject[label],
      costEstimated: estimated.has(label),
    }
  }).sort((a, b) => b.activeDays - a.activeDays)
  const stats: Stats = {
    ...activity(raw), ...usage(raw), projects, commits, cost,
    phrases: raw.phrases, coverage: raw.coverage, badges: [],
  }
  stats.badges = computeBadges(stats)
  return stats
}
