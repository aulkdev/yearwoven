import type { SourceOpts } from './claude-code.js'
import { firstLine, name, webEvents, type Row } from './web.js'
import { isRow, type ExportInput } from './zip.js'

/*
 * Synthetic export assumptions to verify with the owner's export.
 * Each id/conversation_id has an optional title and a mapping containing
 * every branch. Enumerate nodes directly so broken parent/children links
 * can't hide branches or cause cycles. Count each message ID once per
 * conversation across edited and regenerated branches, so edited prompts
 * with new IDs count separately. Skip structural nodes, user_editable_context
 * (custom instructions) and messages marked visually hidden in metadata.
 * Times are Unix seconds. Only string parts of user text and multimodal
 * text can contribute samples.
 */
function promptLine(content: unknown) {
  if (!isRow(content) || !Array.isArray(content.parts)) return
  if (content.content_type !== 'text' && content.content_type !== 'multimodal_text') return
  return firstLine(content.parts.find(part => typeof part === 'string'))
}

function* messages(mapping: Row, opts: SourceOpts) {
  for (const node of Object.values(mapping)) {
    if (isRow(node) && node.message == null) continue
    const message: Row = isRow(node) && isRow(node.message) ? node.message : {}
    const role = isRow(message.author) && message.author.role
    if (role === 'system' || role === 'tool') continue
    if (isRow(message.content) && message.content.content_type === 'user_editable_context') continue
    if (isRow(message.metadata) && message.metadata.is_visually_hidden_from_conversation === true) continue
    const id = name(message.id)
    if (!id || (role !== 'user' && role !== 'assistant')) {
      opts.onWarn('Invalid chatgpt message')
      continue
    }
    const ts = typeof message.create_time === 'number' ? message.create_time * 1000 : NaN
    if (role === 'user') {
      yield { id, ts, kind: 'prompt' as const, text: opts.includeText ? promptLine(message.content) : undefined }
    } else {
      const model = isRow(message.metadata) ? name(message.metadata.model_slug) : undefined
      yield { id, ts, kind: 'assistant' as const, model }
    }
  }
}

export function chatgptEvents(input: ExportInput, opts: SourceOpts) {
  return webEvents('chatgpt', input, opts, row => {
    const id = name(row.id) ?? name(row.conversation_id)
    if (!id || !isRow(row.mapping)) return
    return { id, title: opts.includeText ? firstLine(row.title) : undefined, messages: messages(row.mapping, opts) }
  })
}
