import { JSONParser, TokenType } from '@streamparser/json'
import { Unzip, UnzipInflate, UnzipPassThrough, type UnzipDecoder } from 'fflate'

export type WebKind = 'claude-web' | 'chatgpt'
export type ExportInput = ReadableStream<Uint8Array> | Blob

// fflate buffers compressed chunks for entries that haven't started. Consume
// those bytes with a no-op decoder so even large attachments never inflate.
class Discard implements UnzipDecoder {
  static compression = 0
  ondata!: UnzipDecoder['ondata']
  push() { /* discard compressed bytes */ }
}

// Bound synchronous parser and decompressor work per push even for a
// highly compressible conversation or a large Blob.stream() chunk.
function* slices(data: Uint8Array) {
  for (let i = 0; i < data.length; i += 8192) yield data.subarray(i, i + 8192)
}

async function* bytes(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader()
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) return
      yield* slices(value)
    }
  } finally {
    await reader.cancel()
  }
}

async function* extract(stream: ReadableStream<Uint8Array>) {
  const pending: Uint8Array[] = []
  let found = false, complete = false
  const unzip = new Unzip(file => {
    if (!found && file.name === 'conversations.json') {
      found = true
      unzip.register(UnzipInflate)
      unzip.register(UnzipPassThrough)
      file.ondata = (error, data, final) => {
        if (error) throw new Error('Cannot decompress conversations.json')
        if (data.length) pending.push(data)
        complete = final
      }
    } else {
      unzip.register(class extends Discard { static compression = file.compression })
      file.ondata = () => {}
    }
    file.start()
  })
  let zip: boolean | undefined
  for await (const chunk of bytes(stream)) {
    zip ??= chunk[0] === 0x50 // PK local header, never a JSON array
    if (!zip) {
      yield chunk
      continue
    }
    unzip.push(chunk)
    for (const data of pending) yield* slices(data)
    pending.length = 0
    if (complete) return
  }
  if (zip) throw new Error('Missing or incomplete conversations.json in ZIP')
}

const quote = 0x22, backslash = 0x5c, comma = 0x2c
const openArray = 0x5b, closeArray = 0x5d, openObject = 0x7b, closeObject = 0x7d
const maxTotal = 4 * 1024 ** 3
const maxRow = 64 * 1024 ** 2
interface Limits { totalBytes?: number; rowBytes?: number }

// Bound the input before either parser can buffer an oversized token.
// Only unquoted commas at depth one separate rows in the root array.
async function* jsonChunks(input: ExportInput, limits: Limits = {}) {
  const totalLimit = Math.min(limits.totalBytes ?? maxTotal, maxTotal)
  const rowLimit = Math.min(limits.rowBytes ?? maxRow, maxRow)
  let total = 0, row = 0, depth = 0
  let quoted = false, escaped = false
  const bom = [0xef, 0xbb, 0xbf]
  let matched = 0
  for await (let chunk of extract('stream' in input ? input.stream() : input)) {
    total += chunk.length
    if (total > totalLimit) throw new Error(`conversations.json exceeds ${totalLimit} bytes`)
    while (matched < bom.length && chunk.length) {
      if (chunk[0] !== bom[matched]) {
        if (matched) throw new Error('Invalid conversations JSON')
        matched = bom.length
        break
      }
      matched++
      chunk = chunk.subarray(1)
    }
    if (!chunk.length) continue
    for (let i = 0; i < chunk.length; i++) {
      const byte = chunk[i]
      if (!quoted && depth === 1 && (byte === comma || byte === closeArray)) {
        row = 0
      } else if (depth && ++row > rowLimit) {
        throw new Error(`Conversation exceeds ${rowLimit} bytes`)
      }
      if (quoted) {
        if (escaped) escaped = false
        else if (byte === backslash) escaped = true
        else if (byte === quote) quoted = false
      } else if (byte === quote) quoted = true
      else if (byte === openArray || byte === openObject) depth++
      else if (byte === closeArray || byte === closeObject) depth--
    }
    yield chunk
  }
}

function arrayParser(emit: (value: unknown) => void) {
  const parser = new JSONParser({ paths: ['$.*'], keepStack: false, stringBufferSize: 64 * 1024 })
  parser.onValue = ({ value, parent }) => {
    if (!Array.isArray(parent)) throw new Error('Expected an array of conversations')
    emit(value)
  }
  parser.onError = () => { throw new Error('Invalid conversations JSON') }
  return parser
}

export function isRow(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function openExport(file: ExportInput, limits?: Limits) {
  const chunks = jsonChunks(file, limits)
  // Replay the detection prefix for the caller, then pull only as requested.
  const prefix: Uint8Array[] = []
  let prefixBytes = 0
  // Inspect container starts at array[i].key. A nested marker or a title
  // with the same spelling is not evidence, and messages may be very large.
  const parser = new JSONParser({ paths: [], keepStack: false, stringBufferSize: 8192 })
  let depth = 0
  let key: string | undefined
  let kind: WebKind | undefined
  parser.onToken = ({ token, value }) => {
    if (kind) return
    if (!depth && token !== TokenType.LEFT_BRACKET) throw new Error('Expected an array of conversations')
    if (depth === 2) {
      if (token === TokenType.LEFT_BRACKET && key === 'chat_messages') kind = 'claude-web'
      if (token === TokenType.LEFT_BRACE && key === 'mapping') kind = 'chatgpt'
      if (token !== TokenType.COLON) key = token === TokenType.STRING ? String(value) : undefined
    }
    if (token === TokenType.LEFT_BRACKET || token === TokenType.LEFT_BRACE) depth++
    if (token === TokenType.RIGHT_BRACKET || token === TokenType.RIGHT_BRACE) depth--
  }
  parser.onError = () => { throw new Error('Invalid conversations JSON') }
  try {
    while (!kind) {
      const next = await chunks.next()
      if (next.done) throw new Error('Unrecognized web export')
      parser.write(next.value)
      prefixBytes += next.value.length
      if (!kind && prefixBytes > maxRow) throw new Error('Unrecognized web export in first 64 MiB')
      prefix.push(next.value)
    }
  } catch (error) {
    await chunks.return(undefined)
    throw error
  }
  const conversations = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of prefix) controller.enqueue(chunk)
      prefix.length = 0
    },
    async pull(controller) {
      const next = await chunks.next()
      if (next.done) controller.close()
      else controller.enqueue(next.value)
    },
    async cancel() { await chunks.return(undefined) },
  }, { highWaterMark: 0 })
  return { kind: kind as WebKind, conversations }
}

export async function* conversationRows(input: ExportInput) {
  const pending: unknown[] = []
  const parser = arrayParser(row => pending.push(row))
  for await (const chunk of jsonChunks(input)) {
    parser.write(chunk)
    yield* pending
    pending.length = 0
  }
  if (!parser.isEnded) parser.end()
}
