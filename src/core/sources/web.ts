import { localClock } from '../time.js'
import type { ActivityEvent } from '../types.js'
import type { SourceOpts } from './claude-code.js'
import { conversationRows, isRow, type ExportInput, type WebKind } from './zip.js'

export type WebOptions = Omit<SourceOpts, 'year'> & { year: number | 'all' }

export type Row = Record<string, unknown>
export function name(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : undefined
}

export function firstLine(value: unknown) {
  return typeof value === 'string' ? value.split(/[\r\n\u2028\u2029]/, 1)[0].trim() || undefined : undefined
}

type WebEvent = ActivityEvent & { messageKey: string }

interface Conversation {
  id: string
  title?: string
  messages: Iterable<{
    id: string
    ts: number
    kind: 'prompt' | 'assistant'
    text?: string
    model?: string
  }>
}

const encoder = new TextEncoder()
// Message keys only need to agree within this run. Keep the salt and keys
// out of serialized stats, while session hashes stay stable across machines.
const salt = crypto.randomUUID()
async function hash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(digest, 0, 8), b => b.toString(16).padStart(2, '0')).join('')
}

export async function* webEvents(
  source: WebKind, input: ExportInput, opts: WebOptions,
  read: (row: Row, opts: WebOptions) => Conversation | undefined,
): AsyncGenerator<WebEvent> {
  const ranges = new Map<number, { first: number; last: number }>()
  for await (const row of conversationRows(input)) {
    const conversation = isRow(row) && read(row, opts)
    if (!conversation) {
      opts.onWarn('Invalid ' + source + ' conversation')
      continue
    }
    const seen = new Set<string>()
    let sessionKey: string | undefined
    const titled = new Set<number>()
    for (const message of conversation.messages) {
      const { ts, kind, id } = message
      const year = new Date(ts).getFullYear()
      if (!Number.isFinite(year)) {
        opts.onWarn('Invalid ' + source + ' timestamp')
        continue
      }
      if (opts.year !== 'all' && year !== opts.year) continue
      if (seen.has(id)) continue
      seen.add(id)
      sessionKey ??= await hash(source + ':' + conversation.id)
      const range = ranges.get(year)
      if (range) {
        range.first = Math.min(range.first, ts)
        range.last = Math.max(range.last, ts)
      } else ranges.set(year, { first: ts, last: ts })
      const messageKey = await hash(JSON.stringify([salt, source, conversation.id, id]))
      const event: WebEvent = { source, sessionKey, ts, kind, messageKey }
      if (kind === 'assistant') {
        if (message.model) event.model = message.model
      } else if (opts.includeText) {
        if (message.text) event.text = message.text
        if (conversation.title && !titled.has(year)) {
          event.title = conversation.title
          titled.add(year)
        }
      }
      yield event
    }
  }
  for (const { first, last } of ranges.values()) {
    const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone)
    opts.onCoverage({ from: clock(first).date, to: clock(last).date })
  }
}
