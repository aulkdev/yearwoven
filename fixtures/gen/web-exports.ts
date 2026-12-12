import { strToU8, zipSync } from 'fflate'

const created_at = '2026-06-15T12:00:00Z'

export function claudeConversation() {
  return {
    uuid: 'same-id', name: 'Planning a garden', created_at, updated_at: created_at,
    chat_messages: [
      { uuid: '1', sender: 'human', created_at, text: 'Which flowers bloom first?\nprivate continuation' },
      { uuid: '2', sender: 'assistant', created_at, text: 'private answer' },
      { uuid: '3', sender: 'human', created_at, content: [
        { type: 'image', text: 'private attachment' }, { type: 'text', text: 'Choosing plant varieties' },
      ] },
      { uuid: '4', sender: 'human', created_at: '2025-11-15T12:00:00Z', text: 'private history' },
    ],
  }
}

export function chatgptConversation() {
  const create_time = Date.parse(created_at) / 1000
  function node(id: string, role: string, parent: string, children: string[], text = '', messageId = id) {
    return { id, parent, children, message: { id: messageId, author: { role }, create_time,
      content: { content_type: 'text', parts: [text, 'private continuation'] },
      metadata: { model_slug: 'gpt-4o' } } }
  }
  return {
    conversation_id: 'same-id', title: 'Reviewing the garden plan', create_time,
    mapping: {
      root: { id: 'root', parent: null, children: ['s'], message: null },
      s: node('s', 'system', 'root', ['a']),
      a: node('a', 'user', 's', ['b', 'c'], 'How much water?\nprivate continuation'),
      b: node('b', 'assistant', 'a', ['t'], 'private answer'),
      t: node('t', 'tool', 'b', []),
      c: node('c', 'assistant', 'a', ['d']),
      d: node('d', 'user', 'c', [], 'private duplicate', 'a'),
    },
  }
}

export function exportZip(rows: unknown[]) {
  return zipSync({
    'attachments/example.json': strToU8('private attachment'),
    'conversations.json': strToU8(JSON.stringify(rows)),
    'files.json': strToU8('private file'),
  })
}

// Generate the large input incrementally, including a highly compressible message body.
export function* largeExport() {
  const row = claudeConversation()
  row.chat_messages[0].text = 'x'.repeat(64 * 1024)
  yield '['
  for (let i = 0; i < 4800; i++) yield (i ? ',' : '') + JSON.stringify({ ...row, uuid: String(i) })
  yield ']'
}
