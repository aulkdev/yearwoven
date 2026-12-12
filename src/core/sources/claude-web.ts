import type { SourceOpts } from './claude-code.js'
import { firstLine, name, webEvents, type Row } from './web.js'
import { isRow, type ExportInput } from './zip.js'

/*
 * Synthetic export assumptions to verify with the owner's export.
 * One array element per uuid, optional name, chat_messages in export order.
 * Each message has a uuid, sender and ISO created_at in UTC. Conversation
 * dates don't constrain the year. Only human text or typed text blocks
 * supply samples. Attachments and other block types are ignored.
 */
function promptLine(row: Row) {
  const line = firstLine(row.text)
  if (line || !Array.isArray(row.content)) return line
  for (const block of row.content) {
    if (isRow(block) && block.type === 'text' && typeof block.text === 'string') return firstLine(block.text)
  }
}

function* messages(rows: unknown[], opts: SourceOpts) {
  for (const row of rows) {
    const message: Row = isRow(row) ? row : {}
    const id = name(message.uuid)
    if (!id || (message.sender !== 'human' && message.sender !== 'assistant')) {
      opts.onWarn('Invalid claude-web message')
      continue
    }
    const ts = typeof message.created_at === 'string' ? Date.parse(message.created_at) : NaN
    if (message.sender === 'human') {
      yield { id, ts, kind: 'prompt' as const, text: opts.includeText ? promptLine(message) : undefined }
    } else yield { id, ts, kind: 'assistant' as const }
  }
}

export function claudeWebEvents(input: ExportInput, opts: SourceOpts) {
  return webEvents('claude-web', input, opts, row => {
    const id = name(row.uuid)
    if (!id || !Array.isArray(row.chat_messages)) return
    return { id, title: opts.includeText ? firstLine(row.name) : undefined, messages: messages(row.chat_messages, opts) }
  })
}
