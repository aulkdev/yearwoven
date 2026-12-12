import { localClock } from '../time.js'
import type { ActivityEvent } from '../types.js'
import type { SourceOpts } from './claude-code.js'
import { conversationRows, isRow, type ExportInput, type WebKind } from './zip.js'

export type Row = Record<string, unknown>
export function name(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : undefined
}

export function firstLine(value: unknown) {
  return typeof value === 'string' ? value.split(/[\r\n\u2028\u2029]/, 1)[0].trim() || undefined : undefined
}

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
async function sessionHash(source: WebKind, id: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(source + ':' + id))
  return Array.from(new Uint8Array(digest, 0, 8), b => b.toString(16).padStart(2, '0')).join('')
}

export async function* webEvents(
  source: WebKind, input: ExportInput, opts: SourceOpts,
  read: (row: Row, opts: SourceOpts) => Conversation | undefined,
): AsyncGenerator<ActivityEvent> {
  let first = Infinity, last = -Infinity
  for await (const row of conversationRows(input)) {
    const conversation = isRow(row) && read(row, opts)
    if (!conversation) {
      opts.onWarn('Invalid ' + source + ' conversation')
      continue
    }
    const seen = new Set<string>()
    let sessionKey: string | undefined
    let title = conversation.title
    for (const message of conversation.messages) {
      const { ts, kind, id } = message
      const year = new Date(ts).getFullYear()
      if (!Number.isFinite(year)) {
        opts.onWarn('Invalid ' + source + ' timestamp')
        continue
      }
      if (year !== opts.year || seen.has(id)) continue
      seen.add(id)
      sessionKey ??= await sessionHash(source, conversation.id)
      first = Math.min(first, ts)
      last = Math.max(last, ts)
      const event: ActivityEvent = { source, sessionKey, ts, kind }
      if (kind === 'assistant') {
        event.messageKey = sessionKey + ':' + id
        if (message.model) event.model = message.model
      } else if (opts.includeText) {
        if (message.text) event.text = message.text
        if (title) event.title = title
        title = undefined
      }
      yield event
    }
  }
  if (first <= last) {
    const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone)
    opts.onCoverage({ from: clock(first).date, to: clock(last).date })
  }
}
