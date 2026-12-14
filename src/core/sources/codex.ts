import { createHash } from 'node:crypto'
import { open, readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { countPhrases } from '../phrases.js'
import { projectLabel } from '../project-label.js'
import { localClock } from '../time.js'
import type { ActivityEvent, Tokens } from '../types.js'
import type { SourceOpts } from './claude-code.js'
import { readJsonl } from './jsonl.js'

type Row = Record<string, unknown>
const source = 'codex'
// The vscode source alone also covers automated clients such as Claude Code.
const interactiveClients = new Set(['codex-tui', 'codex_cli_rs', 'codex_vscode'])
const isRow = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const name = (v: unknown) => typeof v === 'string' && v.length ? v : undefined
const count = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : undefined

async function* transcripts(dir: string): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true }).catch((error: unknown) => {
    // The source and individual days in the lookback window are optional.
    if (isRow(error) && error.code === 'ENOENT') return []
    throw error
  })
  for (const entry of entries) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* transcripts(path)
    else if (entry.isFile() && entry.name.endsWith('.jsonl')) yield path
  }
}

// Rollouts are append-only and stay in the directory where the thread began.
// A missing, oversized or malformed last record is inconclusive: stream the file.
async function mayReachYear(path: string, year: number) {
  const file = await open(path, 'r')
  try {
    const { size } = await file.stat()
    const bytes = Buffer.alloc(Math.min(size, 8192))
    const { bytesRead } = await file.read(bytes, 0, bytes.length, size - bytes.length)
    const line = bytes.toString('utf8', 0, bytesRead).trimEnd().split('\n').at(-1)
    if (!line || bytesRead !== bytes.length) return true
    try {
      const row: unknown = JSON.parse(line)
      if (isRow(row) && typeof row.timestamp === 'string')
        return !(new Date(row.timestamp).getFullYear() < year)
    } catch {
      // The tail may begin partway through the final line.
    }
    return true
  } finally {
    await file.close()
  }
}

async function* rollouts(dir: string, year: number) {
  const sessions = join(dir, 'sessions')
  const years = await readdir(sessions).catch((error: unknown) => {
    if (isRow(error) && error.code === 'ENOENT') return []
    throw error
  })
  for (const folder of years.sort()) {
    if (!/^\d{4}$/.test(folder) || Number(folder) > year) continue
    for await (const path of transcripts(join(sessions, folder)))
      if (Number(folder) === year || await mayReachYear(path, year)) yield path
  }
}

export async function codexCwds(codexDir: string, year = new Date().getFullYear()): Promise<string[]> {
  const paths = new Set<string>()
  for await (const path of rollouts(codexDir, year)) {
    // The event pass reports corrupt lines. Stop before any inherited metadata.
    for await (const row of readJsonl(path, () => {})) {
      if (!isRow(row) || row.type !== 'session_meta' || !isRow(row.payload)) break
      const cwd = name(row.payload.cwd)
      if (cwd) paths.add(cwd)
      break
    }
  }
  return [...paths]
}

function userText(payload: Row): string | undefined {
  // Response items duplicate user events and also include injected context.
  if (payload.type === 'user_message') return name(payload.message)
  const item = payload.item
  if (payload.type !== 'item_completed' || !isRow(item) || item.type !== 'UserMessage') return
  if (!Array.isArray(item.content)) return
  const parts: string[] = []
  for (const part of item.content)
    if (isRow(part) && part.type === 'text' && typeof part.text === 'string') parts.push(part.text)
  return parts.join('\n')
}

const injected = /^(?:<(?:environment_context|user_instructions|subagent_notification|turn_aborted|skill)\b|# AGENTS\.md instructions\b|Another language model started to solve this problem\b)/i

type Baseline = { gross: number; output: number; cached?: number; pendingCache?: number; cacheLimit?: number }

function usageDelta(info: unknown, key: string, totals: Map<string, Baseline>): Tokens | undefined {
  if (!isRow(info) || !isRow(info.total_token_usage)) return
  const usage = info.total_token_usage
  const prev = totals.get(key)
  const input = count(usage.input_tokens)
  const cached = count(usage.cached_input_tokens)
  const output = count(usage.output_tokens)
  if (input === undefined && cached === undefined && output === undefined) return
  const gross = input ?? prev?.gross ?? 0
  const total: Baseline = { gross, output: output ?? prev?.output ?? 0 }
  const increase = gross - (prev?.gross ?? 0)
  const produced = total.output - (prev?.output ?? 0)
  if (input === undefined) {
    // Defer a cache-only reading until its gross input is known.
    total.pendingCache = cached ?? prev?.pendingCache
    total.cached = prev?.cached
    // Each cumulative reading bounds how much of the previous gross was cached.
    total.cacheLimit = Math.min(prev?.cacheLimit ?? gross, cached ?? gross)
  } else {
    // A gross reset invalidates both the old split and any pending reading.
    const split = cached ?? (increase < 0 ? undefined : prev?.pendingCache ?? prev?.cached)
    if (split !== undefined) total.cached = Math.min(gross, split)
  }
  totals.set(key, total)
  if (increase < 0 || produced < 0 || (!increase && !produced)) return
  // A late split can describe input already counted. Charge only new input,
  // and only the provable cached portion when the previous split was unknown.
  const priorCacheLimit = prev?.cached ?? prev?.cacheLimit ?? prev?.gross ?? 0
  const cacheRead = Math.min(increase, Math.max(0, (total.cached ?? 0) - priorCacheLimit))
  return { input: increase - cacheRead, cacheRead, output: produced, cacheWrite: 0 }
}

async function* fileEvents(
  path: string, home: string, opts: SourceOpts, totals: Map<string, Baseline>,
): AsyncGenerator<ActivityEvent> {
  let sessionKey: string | undefined
  let cwd: string | undefined
  let model: string | undefined
  let interactive = false
  let userTurn = true
  let spawned = false
  let replaying = false
  let reviewing = false
  for await (const row of readJsonl(path, n => opts.onWarn('Invalid Codex transcript line ' + n))) {
    if (!isRow(row) || !isRow(row.payload)) continue
    const payload = row.payload
    if (row.type === 'session_meta') {
      // A child rollout can replay its parent's header. Only the first identifies this file.
      const id = name(payload.id)
      if (!id || sessionKey) continue
      sessionKey = createHash('sha256').update(source + ':' + id).digest('hex').slice(0, 16)
      cwd = name(payload.cwd)
      interactive = interactiveClients.has(name(payload.originator) ?? '') && payload.source !== 'exec'
      // Structural markers only. Never read parent identifiers or agent metadata values.
      spawned = 'parent_thread_id' in payload || 'agent_path' in payload || 'subagent_history_start_ordinal' in payload
      continue
    }
    if (!sessionKey) continue
    if (row.type === 'event_msg' && payload.type === 'task_started') {
      const attribution = payload.turn_attribution
      const trigger = isRow(attribution) ? attribution.turn_trigger : undefined
      userTurn = trigger === undefined || trigger === 'user'
      // Spawned rollouts can include root turns copied from the parent.
      replaying = spawned && !!name(payload.root_turn_id) && payload.root_turn_id === payload.turn_id
      continue
    }
    if (replaying) continue
    if (row.type === 'turn_context') {
      model = name(payload.model)
      continue
    }
    if (row.type !== 'event_msg' && row.type !== 'response_item') continue
    const event = row.type === 'event_msg'
    if (event && (payload.type === 'entered_review_mode' || payload.type === 'exited_review_mode')) {
      reviewing = payload.type === 'entered_review_mode'
      continue
    }
    // Establish the baseline even when a session started in December.
    const tokens = event && payload.type === 'token_count' ? usageDelta(payload.info, sessionKey, totals) : undefined
    if (typeof row.timestamp !== 'string') continue
    const ts = Date.parse(row.timestamp)
    if (new Date(ts).getFullYear() !== opts.year) continue
    let detail: Omit<ActivityEvent, 'source' | 'sessionKey' | 'ts' | 'project'>
    if (tokens) {
      detail = { kind: 'assistant', model, tokens }
    } else if (!event && (payload.type === 'function_call' || payload.type === 'custom_tool_call')) {
      detail = { kind: 'tool', tool: name(payload.name) ?? 'other' }
    } else if (!event && (payload.type === 'web_search_call' || payload.type === 'tool_search_call')) {
      detail = { kind: 'tool', tool: payload.type === 'web_search_call' ? 'web_search' : 'tool_search' }
    } else if (event && payload.type === 'turn_aborted') {
      detail = { kind: 'interrupt' }
    } else {
      if (!event || !interactive || !userTurn || spawned || reviewing) continue
      const text = userText(payload)
      if (!text?.trim() || injected.test(text.trimStart())) continue
      detail = { kind: 'prompt', phraseHits: countPhrases(text), ...(opts.includeText ? { text } : {}) }
    }
    yield { source, sessionKey, ts, project: cwd ? projectLabel(cwd, home, opts.labels) : undefined, ...detail }
  }
}

export async function* codexEvents(codexDir: string, opts: SourceOpts): AsyncGenerator<ActivityEvent> {
  const home = basename(codexDir) === '.codex' ? dirname(codexDir) : homedir()
  const totals = new Map<string, Baseline>()
  let files = 0
  let first = Infinity
  let last = -Infinity
  for await (const path of rollouts(codexDir, opts.year)) {
    for await (const event of fileEvents(path, home, opts, totals)) {
      first = Math.min(first, event.ts)
      last = Math.max(last, event.ts)
      yield event
    }
    if (++files % 250 === 0) opts.onProgress?.(files)
  }
  if (first <= last) {
    const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone)
    const from = clock(first).date
    opts.onCoverage({ from, to: clock(last).date, transcriptFrom: from })
  }
}
