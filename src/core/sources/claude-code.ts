import { createHash } from 'node:crypto'
import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { countPhrases } from '../phrases.js'
import { projectLabel } from '../project-label.js'
import { calendar, localClock } from '../time.js'
import type { ActivityEvent, Coverage, Tokens } from '../types.js'
import { readJsonl } from './jsonl.js'

export interface SourceOpts {
  year: number
  includeText?: boolean
  onWarn: (m: string) => void
  onProgress?: (files: number) => void
  onCoverage: (c: Coverage) => void
  labels: Map<string, string>
}

type Row = Record<string, unknown>
const source = 'claude-code'
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const count = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0
const name = (v: unknown) => typeof v === 'string' && v.length ? v : undefined

function unreadable(error: unknown, warn: SourceOpts['onWarn']) {
  if (!isRow(error) || (error.code !== 'ELOOP' && error.code !== 'EACCES')) throw error
  warn('Skipped unreadable Claude Code source')
}

async function* transcripts(dir: string, warn: SourceOpts['onWarn']): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true }).catch((error: unknown) => {
    unreadable(error, warn)
    return []
  })
  for (const entry of entries) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* transcripts(path, warn)
    else if (entry.name.endsWith('.jsonl') && (entry.isFile() || await isSource(path, warn))) yield path
  }
}

// Only open regular files in the three source locations. Missing sources are optional.
async function isSource(path: string, warn: SourceOpts['onWarn'], directory = false) {
  try {
    const info = await stat(path)
    return directory ? info.isDirectory() : info.isFile()
  } catch (error) {
    if (isRow(error) && error.code === 'ENOENT') return false
    unreadable(error, warn)
    return false
  }
}

async function* records(dir: string, warn: SourceOpts['onWarn']) {
  async function* rows(path: string, kind: string) {
    try {
      yield* readJsonl(path, n => warn('Invalid Claude Code ' + kind + ' line ' + n))
    } catch (error) {
      unreadable(error, warn)
    }
  }
  const projects = join(dir, 'projects')
  const history = join(dir, 'history.jsonl')
  if (await isSource(projects, warn, true)) {
    for await (const path of transcripts(projects, warn)) {
      for await (const row of rows(path, 'transcript')) {
        if (isRow(row) && (row.type === 'user' || row.type === 'assistant'))
          yield { row, history: false, cwd: name(row.cwd) }
      }
    }
  }
  if (await isSource(history, warn)) {
    for await (const row of rows(history, 'history')) {
      if (isRow(row) && typeof row.display === 'string')
        yield { row, history: true, cwd: name(row.project) }
    }
  }
}

export async function claudeCodeCwds(claudeDir: string): Promise<string[]> {
  const paths = new Set<string>()
  // The event pass reports corrupt lines. Git discovery only needs usable directories.
  for await (const { cwd } of records(claudeDir, () => {})) if (cwd) paths.add(cwd)
  return [...paths]
}

function userText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  const parts: string[] = []
  for (const item of content) {
    if (!isRow(item)) continue
    if (item.type === 'tool_result') return ''
    if (item.type === 'text' && typeof item.text === 'string') parts.push(item.text)
  }
  return parts.join('\n')
}

type Base = Pick<ActivityEvent, 'source' | 'sessionKey' | 'ts' | 'project' | 'sourceOrder'>

function* assistantEvents(base: Base, message: Row, messages: Set<string>,
  pending: Map<string, ActivityEvent>, tools: Set<string>): Generator<ActivityEvent> {
  const messageKey = name(message.id)
  if (messageKey && !messages.has(messageKey)) {
    const usage = message.usage
    const first = pending.get(messageKey)
    const model = name(message.model) ?? first?.model
    if (isRow(usage) && [usage.input_tokens, usage.output_tokens, usage.cache_creation_input_tokens,
      usage.cache_read_input_tokens].some(n => count(n))) {
      messages.add(messageKey)
      pending.delete(messageKey)
      const tokens: Tokens = {
        input: count(usage.input_tokens),
        output: count(usage.output_tokens),
        cacheWrite: count(usage.cache_creation_input_tokens),
        cacheRead: count(usage.cache_read_input_tokens),
      }
      const hour = isRow(usage.cache_creation) ? count(usage.cache_creation.ephemeral_1h_input_tokens) : 0
      if (hour) tokens.cacheWrite1h = Math.min(hour, tokens.cacheWrite)
      // Only transcript requests have a known prompt length. Daily cache totals do not.
      if (model?.toLowerCase() === 'claude-haiku-5-5' && tokens.input + tokens.cacheRead + tokens.cacheWrite > 100_000)
        tokens.longContext = { ...tokens }
      yield { ...(first ?? base), kind: 'assistant', messageKey, model, tokens }
    } else if (!first) {
      // Keep the original time and model if usage arrives in a later chunk.
      pending.set(messageKey, { ...base, kind: 'assistant', messageKey, model })
    }
  }
  // An additional chunk of a known message can still introduce a new tool call.
  if (!Array.isArray(message.content)) return
  for (const item of message.content) {
    if (!isRow(item) || item.type !== 'tool_use') continue
    const id = name(item.id)
    if (!id || tools.has(id)) continue
    tools.add(id)
    yield { ...base, kind: 'tool', tool: name(item.name) ?? 'other' }
  }
}

function splitTokens(total: number, usage: unknown): Tokens {
  const model: Row = isRow(usage) ? usage : {}
  const inputWeight = count(model.inputTokens)
  const sum = inputWeight + count(model.outputTokens)
  // Daily totals cover input + output only. Estimate cache usage separately.
  if (!sum) return { input: total, output: 0, cacheWrite: 0, cacheRead: 0 }
  const input = Math.round(total * inputWeight / sum)
  return {
    input, output: total - input,
    cacheWrite: Math.round(total * count(model.cacheCreationInputTokens) / sum),
    cacheRead: Math.round(total * count(model.cacheReadInputTokens) / sum),
  }
}

async function* cacheEvents(
  dir: string, opts: SourceOpts, transcriptDates: ReadonlySet<string>, covered: Set<string>,
): AsyncGenerator<ActivityEvent> {
  const path = join(dir, 'stats-cache.json')
  if (!await isSource(path, opts.onWarn)) return
  let cache: unknown
  try {
    cache = JSON.parse(await readFile(path, 'utf8'))
  } catch {
    opts.onWarn('Cannot read Claude Code stats-cache.json')
    return
  }
  if (!isRow(cache)) return
  const usage: Row = isRow(cache.modelUsage) ? cache.modelUsage : {}
  const available = new Set(calendar(opts.year).filter(date => !transcriptDates.has(date)))
  function* days(rows: unknown) {
    if (!Array.isArray(rows)) return
    for (const row of rows) {
      if (!isRow(row) || typeof row.date !== 'string' || !available.has(row.date)) continue
      const ts = Date.parse(row.date + 'T12:00:00')
      const base: Base = { source, ts, sessionKey: 'cache:' + row.date }
      yield { row, base, date: row.date }
    }
  }
  for (const { row, base, date } of days(cache.dailyModelTokens)) {
    if (!isRow(row.tokensByModel)) continue
    for (const [model, amount] of Object.entries(row.tokensByModel)) {
      if (model === '<synthetic>') continue
      const total = count(amount)
      if (!total) continue
      covered.add(date)
      yield { ...base, dailyTotal: true, kind: 'assistant', model, tokens: splitTokens(total, usage[model]) }
    }
  }
  for (const { row, base, date } of days(cache.dailyActivity)) {
    const calls = count(row.toolCallCount)
    // Session totals establish coverage but cannot identify individual sessions or prompts.
    if (calls || count(row.sessionCount)) covered.add(date)
    for (let i = 0; i < calls; i++) yield { ...base, dailyTotal: true, kind: 'tool', tool: 'other' }
  }
}

export async function* claudeCodeEvents(claudeDir: string, opts: SourceOpts): AsyncGenerator<ActivityEvent> {
  const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const home = basename(claudeDir) === '.claude' ? dirname(claudeDir) : homedir()
  const promptedSessions = new Set<string>()
  const messages = new Set<string>()
  const pending = new Map<string, ActivityEvent>()
  const tools = new Set<string>()
  const covered = new Set<string>()
  const transcriptDates = new Set<string>()
  function observe(ts: number, history = false) {
    const { date } = clock(ts)
    covered.add(date)
    if (!history) transcriptDates.add(date)
  }

  let sourceOrder = 0
  for await (const { row, history, cwd } of records(claudeDir, opts.onWarn)) {
    const id = name(row.sessionId)
    if (!id || (history && promptedSessions.has(id))) continue
    if (typeof row.timestamp !== 'string' && typeof row.timestamp !== 'number') continue
    const ts = typeof row.timestamp === 'string' ? Date.parse(row.timestamp) : row.timestamp
    if (new Date(ts).getFullYear() !== opts.year) continue
    const base: Base = {
      source, ts, sourceOrder: sourceOrder++,
      sessionKey: createHash('sha256').update(source + ':' + id).digest('hex').slice(0, 16),
      project: cwd ? projectLabel(cwd, home, opts.labels) : undefined,
    }

    const message = !history && isRow(row.message) ? row.message : undefined
    if (!history && row.type === 'assistant') {
      if (!message || message.model === '<synthetic>') continue
      for (const event of assistantEvents(base, message, messages, pending, tools)) {
        observe(event.ts)
        // A later billed chunk also covers its own date for cache exclusion.
        if (event.ts !== ts) observe(ts)
        yield event
      }
    } else {
      if (!history) {
        if (row.isMeta === true || row.isSidechain === true || row.isCompactSummary === true) continue
        const origin = isRow(row.origin) ? row.origin.kind : undefined
        if (origin !== undefined && origin !== 'human') continue
      }
      const text = userText(history ? row.display : message?.content)
      const start = text.trimStart()
      if (!start || /^<(command-name|local-command-stdout|task-notification|command-message)>/.test(start)) continue
      if (start.startsWith('[Request interrupted by user')) {
        if (history) continue
        yield { ...base, kind: 'interrupt' }
      } else {
        if (!history) promptedSessions.add(id)
        yield { ...base, kind: 'prompt', ...(history && { historyOnly: true }), phraseHits: countPhrases(text), ...(opts.includeText ? { text } : {}) }
      }
      observe(ts, history)
    }
  }

  for (const event of pending.values()) {
    observe(event.ts)
    yield event
  }
  yield* cacheEvents(claudeDir, opts, transcriptDates, covered)
  if (covered.size) {
    const sorted = [...covered].sort()
    const transcriptFrom = sorted.find(date => transcriptDates.has(date))
    const to = sorted[sorted.length - 1]
    const transcriptTo = [...transcriptDates].sort().at(-1)
    opts.onCoverage({ from: sorted[0], to, ...(transcriptFrom && { transcriptFrom }),
      ...(transcriptTo && transcriptTo < to && { transcriptTo }) })
  }
}
