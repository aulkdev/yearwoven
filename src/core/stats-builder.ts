import { longestStretch, maxSlots, slotMs } from './session.js'
import { phraseKeys } from './phrases.js'
import { localClock } from './time.js'
import type { ActivityEvent, Coverage, DailyUsage, DayAgg, ProjectAgg, RawAggregates, SessionAgg, SourceId, TokenCounts, Tokens } from './types.js'

const pad = (n: number) => String(n).padStart(2, '0')
const hours = (): number[] => Array(24).fill(0)
export const emptyTokens = (): Tokens => ({ input: 0, output: 0, cacheWrite: 0, cacheRead: 0 })

function addCounts(target: TokenCounts, delta: TokenCounts) {
  target.input += delta.input
  target.output += delta.output
  target.cacheWrite += delta.cacheWrite
  target.cacheRead += delta.cacheRead
  if (delta.cacheWrite1h) target.cacheWrite1h = (target.cacheWrite1h ?? 0) + delta.cacheWrite1h
}

export function addTokens(target: Tokens, delta: Tokens) {
  addCounts(target, delta)
  if (delta.longContext) addCounts(target.longContext ??= emptyTokens(), delta.longContext)
}

function newDay(): DayAgg {
  return {
    prompts: 0, assistant: 0, tools: 0, interrupts: 0, sessions: [], minutes: 0, slots: '0'.repeat(24), midnightPrompt: false,
    tokens: emptyTokens(), bySource: { 'claude-code': 0, codex: 0 },
  }
}

function dailyUsage(day: DayAgg, source: SourceId): DailyUsage {
  const sources = day.usageBySource ??= {}
  return sources[source] ??= {}
}

function newProject(): ProjectAgg {
  return {
    sessions: [], days: [], prompts: 0, tools: 0, commitKeys: [], added: 0, deleted: 0,
    hours: hours(), tokensByModel: Object.create(null),
  }
}

export class StatsBuilder {
  private readonly clock: ReturnType<typeof localClock>
  private readonly raw: RawAggregates
  private readonly times = new Map<string, { ts: number; order: number; project?: string }[]>()
  private readonly promptTimes = new Map<string, number[]>()
  private readonly messages = new Set<string>()
  private readonly commits = new Set<string>()
  private readonly members = new Map<string[], Set<string>>()

  constructor(year: number, timeZone: string) {
    this.clock = localClock(timeZone)
    // Model, project, session and tool names are arbitrary keys from local data.
    this.raw = {
      year, timeZone, days: {}, hours: hours(), sessions: Object.create(null),
      projects: Object.create(null), models: Object.create(null), tools: Object.create(null),
      tokensBySource: {}, coverage: {}, warnings: [],
      phrases: { thanks: 0, please: 0, sorry: 0, wait: 0, perfect: 0, wtf: 0, lgtm: 0, again: 0 },
    }
  }

  setCoverage(source: SourceId, coverage: Coverage): void {
    this.raw.coverage[source] = { ...coverage }
  }

  warn(msg: string): void {
    this.raw.warnings.push(msg)
  }

  private include(list: string[], key: string) {
    let seen = this.members.get(list)
    if (!seen) this.members.set(list, seen = new Set())
    if (seen.has(key)) return
    seen.add(key)
    list.push(key)
  }

  add(e: ActivityEvent): void {
    const { date, hour } = this.clock(e.ts)
    const raw = this.raw
    if (!date.startsWith(`${raw.year}-`)) return

    if (e.kind === 'commit') {
      if (!e.commit || this.commits.has(e.commit.key)) return
      this.commits.add(e.commit.key)
      const project = raw.projects[e.project ?? 'unknown'] ??= newProject()
      project.commitKeys.push(e.commit.key)
      const { added, deleted } = e.commit
      const lines = project.commitLines ??= Object.create(null)
      lines[e.commit.key] = { added, deleted }
      project.added += e.commit.added
      project.deleted += e.commit.deleted
      return
    }

    if ((e.kind === 'assistant' || e.kind === 'prompt') && e.messageKey !== undefined) {
      const key = e.source + ':' + e.messageKey
      if (this.messages.has(key)) return
      this.messages.add(key)
    }

    const { sessionKey, ts, source } = e
    const day = raw.days[date] ??= newDay()
    const project = e.project === undefined ? undefined : (raw.projects[e.project] ??= newProject())
    if (e.kind === 'tool') {
      const name = e.tool ?? 'other'
      raw.tools[name] = (raw.tools[name] ?? 0) + 1
      day.tools++
      if (project) project.tools++
    }
    if (e.kind === 'assistant') this.recordAssistant(e, day, project)
    if (e.dailyTotal) return
    const session: SessionAgg = raw.sessions[sessionKey] ??= { source, first: ts, last: ts, prompts: 0, tools: 0, minutes: 0 }
    session.first = Math.min(session.first, ts)
    session.last = Math.max(session.last, ts)
    let times = this.times.get(sessionKey)
    if (!times) this.times.set(sessionKey, times = [])
    times.push({ ts, order: e.sourceOrder ?? times.length, project: e.project })
    this.include(day.sessions, sessionKey)

    if (project) this.include(project.sessions, sessionKey)

    switch (e.kind) {
      case 'prompt': {
        day.prompts++
        day.bySource[source]++
        if (hour < 5) day.midnightPrompt = true
        raw.hours[hour]++
        session.prompts++
        let prompts = this.promptTimes.get(sessionKey)
        if (!prompts) this.promptTimes.set(sessionKey, prompts = [])
        prompts.push(ts)
        if (e.historyOnly) session.historyOnly = true
        if (project && e.project !== undefined) {
          const counts = dailyUsage(day, source).promptsByProject ??= Object.create(null)
          counts[e.project] = (counts[e.project] ?? 0) + 1
          this.include(project.days, date)
          project.prompts++
          project.hours[hour]++
        }
        if (e.phraseHits) {
          for (const key of phraseKeys) raw.phrases[key] += e.phraseHits[key] ?? 0
        }
        break
      }
      case 'tool':
        session.tools++
        break
      case 'interrupt':
        day.interrupts++
        session.interrupts = (session.interrupts ?? 0) + 1
        break
    }
  }

  private recordAssistant(e: ActivityEvent, day: DayAgg, project?: ProjectAgg) {
    const raw = this.raw
    const { source } = e
    if (!e.dailyTotal) day.assistant++
    if (!e.model && !e.tokens) return
    const model = e.model ?? 'unknown'
    const usage = raw.models[model] ??= { ...emptyTokens(), messages: 0 }
    if (!e.dailyTotal) usage.messages++
    if (!e.tokens) return
    addTokens(usage, e.tokens)
    addTokens(day.tokens, e.tokens)
    const sourceModels = raw.tokensBySource[source] ??= Object.create(null)
    addTokens(sourceModels[model] ??= emptyTokens(), e.tokens)
    const models = project ? project.tokensByModel : (dailyUsage(day, source).unlinkedByModel ??= Object.create(null))
    addTokens(models[model] ??= emptyTokens(), e.tokens)
  }

  result(): RawAggregates {
    const slots = new Map<string, bigint>()
    for (const day of Object.values(this.raw.days)) day.minutes = 0
    for (const [key, events] of this.times) {
      const session = this.raw.sessions[key]
      // Session attribution follows source order, even for delayed assistants.
      let first: typeof events[number] | undefined
      for (const event of events)
        if (event.project !== undefined && (!first || event.order < first.order)) first = event
      if (first) session.project = first.project
      const prompts = this.promptTimes.get(key)
      if (!prompts) continue
      events.sort((a, b) => a.ts - b.ts || a.order - b.order)
      const times = events.map(e => e.ts)
      prompts.sort((a, b) => a - b)
      const { start, elapsed, count } = longestStretch(session.historyOnly ? prompts : times, prompts)
      session.stretchPrompts = count
      // Use the first known label within this stretch, even for resumed sessions.
      const project = events.find(e => e.ts >= start && e.ts <= start + elapsed && e.project !== undefined)?.project
      if (project !== session.project) session.stretchProject = project ?? null
      else delete session.stretchProject
      const { date, hour, minute } = this.clock(start)
      session.start = date + 'T' + pad(hour) + ':' + pad(minute)
      const bins = Math.min(maxSlots, Math.floor(elapsed / slotMs) + 1)
      session.activity = Array<number>(bins).fill(0)
      for (const ts of prompts) {
        if (ts < start || ts > start + elapsed) continue
        const slot = Math.floor((ts - start) / slotMs)
        if (slot < bins) session.activity[slot]++
      }
      let active = 0
      for (let i = 0; i < times.length; i++) {
        const { date, hour, minute } = this.clock(times[i])
        const slot = hour * 4 + Math.floor(minute / 15)
        slots.set(date, (slots.get(date) ?? 0n) | (1n << BigInt(slot)))
        if (!i) continue
        const gap = times[i] - times[i - 1]
        if (gap === 0 || gap > 30 * 60000) continue
        active += gap
        // Attribute a gap crossing midnight to the date of the later event.
        this.raw.days[date].minutes += gap / 60000
      }
      session.minutes = active / 60000
      if (elapsed !== active) session.elapsedMinutes = elapsed / 60000
      else delete session.elapsedMinutes
    }
    for (const [date, bits] of slots) this.raw.days[date].slots = bits.toString(16).padStart(24, '0')
    return this.raw
  }
}
