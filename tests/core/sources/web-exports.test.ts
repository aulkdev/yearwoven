import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'esbuild'
import { strToU8, zipSync } from 'fflate'
import { expect, test, vi } from 'vitest'
import { chatgptConversation, claudeConversation, exportZip } from '../../../fixtures/gen/web-exports.js'
import { exportInput } from '../../../src/cli/export-input.js'
import { buildDigest } from '../../../src/core/digest.js'
import { chatgptEvents } from '../../../src/core/sources/chatgpt.js'
import { claudeWebEvents } from '../../../src/core/sources/claude-web.js'
import { openExport } from '../../../src/core/sources/zip.js'
import type { ActivityEvent } from '../../../src/core/types.js'

const options = () => ({ year: 2026, labels: new Map(), onWarn: vi.fn(), onCoverage: vi.fn() })
const stream = (...rows: unknown[]) => new Blob([JSON.stringify(rows)]).stream()
async function list(events: AsyncIterable<ActivityEvent>) {
  const result: ActivityEvent[] = []
  for await (const event of events) result.push(event)
  return result
}

test('detects export kind from zip and from bare conversations.json', async () => {
  for (const [kind, row] of [['chatgpt', chatgptConversation()], ['claude-web', claudeConversation()]] as const) {
    const rows = [null, { title: 'mapping', nested: { chat_messages: [] } }, row]
    for (const file of [new Blob([exportZip(rows).slice().buffer]), new Blob([JSON.stringify(rows)])]) {
      const result = await openExport(file)
      expect(result.kind).toBe(kind)
      expect(await new Response(result.conversations).json()).toEqual(rows)
    }
  }
})

test('detects the container before consuming its messages and propagates cancellation', async () => {
  const cancel = vi.fn()
  const input = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('[{"title":"mapping","chat_messages":['))
    },
    cancel,
  })
  const { kind, conversations } = await openExport(input)
  expect(kind).toBe('claude-web')
  await conversations.cancel()
  expect(cancel).toHaveBeenCalledOnce()
}, 1500)

test('CLI stream adapter accepts ZIPs and bare files, including split UTF-8', async ({ onTestFinished }) => {
  const dir = await mkdtemp(join(tmpdir(), 'web-test-'))
  onTestFinished(() => rm(dir, { recursive: true, force: true }))
  const path = join(dir, 'unrelated-name')
  const row = chatgptConversation()
  row.title = '🌸 Garden planning'
  await writeFile(path, exportZip([row]))
  const opened = await openExport(exportInput(path))
  expect(opened.kind).toBe('chatgpt')
  await opened.conversations.cancel()
  const opts = { ...options(), includeText: true }
  expect((await list(chatgptEvents(exportInput(path), opts)))[0].title).toBe(row.title)
  await writeFile(path, JSON.stringify([claudeConversation()]))
  expect(await list(claudeWebEvents(exportInput(path), opts))).toHaveLength(3)
  const input = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const byte of exportZip([row])) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    },
  })
  const { conversations } = await openExport(input)
  expect((await list(chatgptEvents(conversations, opts)))[0].title).toBe(row.title)
})

test('source streams accept stored ZIP entries and ignore lookalikes under attachments', async () => {
  const other = { 'attachments/conversations.json': strToU8(JSON.stringify([chatgptConversation()])) }
  const bytes = zipSync({ ...other, 'conversations.json': strToU8(JSON.stringify([claudeConversation()])) }, { level: 0 })
  const file = new Blob([bytes.slice().buffer])
  expect(await list(claudeWebEvents(file.stream(), options()))).toHaveLength(3)
  await expect(openExport(new Blob([zipSync(other).slice().buffer]))).rejects.toThrow('Missing or incomplete')
})

test('UTC instants use local year boundaries even across conversation creation years', async () => {
  const row = chatgptConversation()
  const message = row.mapping.a.message
  const start = new Date(2026, 0, 1).getTime()
  const mapping = {
    before: { message: { ...message, id: 'before', create_time: start / 1000 - 1 } },
    after: { message: { ...message, id: 'after', create_time: start / 1000 + 0.5 } },
  }
  const events = await list(chatgptEvents(stream({ ...row, create_time: 1, mapping }), options()))
  expect(events.map(e => e.ts)).toEqual([start + 500])
})

test('malformed nodes warn privately and do not hide later messages or conversations', async () => {
  const opts = options()
  const row = chatgptConversation()
  const message = row.mapping.a.message
  const mapping = { ...row.mapping, missing: { message: {} }, bad: { message: { ...message, create_time: null } },
    old: { message: { ...message, id: 'old', create_time: 1 } }, unknown: { message: {
      ...message, author: { role: 'private' },
    } } }
  const events = await list(chatgptEvents(stream({ mapping }, { id: 'second', mapping }, row), opts))
  expect(events).toHaveLength(6)
  expect(opts.onWarn).toHaveBeenCalledTimes(4)
  expect(JSON.stringify(opts.onWarn.mock.calls)).not.toContain('private')
  await expect(list(chatgptEvents(new Blob(['[{"title": private}']).stream(), opts)))
    .rejects.toThrow('Invalid conversations JSON')
  await expect(openExport(stream({ mapping: 'private' }))).rejects.toThrow('Unrecognized web export')
})

test('chatgpt: branches in mapping counted once per message id', async () => {
  const opts = options()
  const events = await list(chatgptEvents(stream(chatgptConversation()), opts))
  expect(events.map(e => e.kind)).toEqual(['prompt', 'assistant', 'assistant'])
  expect(events[1].model).toBe('gpt-4o')
  expect(events.every(e => !e.tokens && !e.text && !e.title)).toBe(true)
  expect(opts.onWarn).not.toHaveBeenCalled()
})

test('only in-year messages', async () => {
  const opts = options()
  const row = claudeConversation()
  const events = await list(claudeWebEvents(stream(null, {}, { ...row, chat_messages: [
    null, {}, { ...row.chat_messages[0], created_at: 'bad' }, ...row.chat_messages,
  ] }), opts))
  expect(opts.onWarn).toHaveBeenCalledTimes(5)
  expect(events.map(e => e.kind)).toEqual(['prompt', 'assistant', 'prompt'])
  expect(events[0].ts).toBe(Date.parse(row.created_at))
  expect(events[0].sessionKey).toMatch(/^[a-f0-9]{16}$/)
  expect(new Set(events.map(e => e.sessionKey)).size).toBe(1)
  expect(JSON.stringify(events)).not.toMatch(/garden|flowers|private|same-id/)
  expect(opts.onCoverage).toHaveBeenCalledOnce()
})

test('conversation titles used as digest samples when includeText', async () => {
  const opts = { ...options(), includeText: true }
  async function* events() {
    yield* claudeWebEvents(stream(claudeConversation()), opts)
    yield* chatgptEvents(stream(chatgptConversation()), opts)
  }
  const digest = await buildDigest(events(), 'web', 2026)
  expect(digest.samples.map(s => s.text).sort()).toEqual([
    'Choosing plant varieties', 'How much water?', 'Planning a garden', 'Reviewing the garden plan',
    'Which flowers bloom first?',
  ])
})

// Runs in the regular CI test job. Use a fresh process so maxRSS excludes the test runner.
test('streams a 300 MB synthetic conversations.json under 300 MB RSS', async ({ onTestFinished }) => {
  const dir = await mkdtemp(join(tmpdir(), 'web-rss-'))
  onTestFinished(() => rm(dir, { recursive: true, force: true }))
  const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: `
    import { openSync, writeFileSync, closeSync } from 'node:fs'
    import { Zip, ZipDeflate, strToU8 } from 'fflate'
    import { largeExport } from './fixtures/gen/web-exports.ts'
    import { exportInput } from './src/cli/export-input.ts'
    import { openExport } from './src/core/sources/zip.ts'
    import { claudeWebEvents } from './src/core/sources/claude-web.ts'
    const fd = openSync('export.zip', 'w')
    const zip = new Zip((error, chunk) => {
      if (error) throw error
      writeFileSync(fd, chunk)
    })
    const entry = new ZipDeflate('conversations.json', { level: 1 })
    zip.add(entry)
    let size = 0
    for (const text of largeExport()) {
      const chunk = strToU8(text)
      size += chunk.length
      entry.push(chunk)
    }
    entry.push(new Uint8Array(), true)
    zip.end()
    closeSync(fd)
    const { conversations } = await openExport(exportInput('export.zip'))
    let count = 0
    for await (const event of claudeWebEvents(conversations, {year:2026, onCoverage() {}, onWarn() {throw Error()}}))
      count++
    console.log(JSON.stringify({size, count, rss: process.resourceUsage().maxRSS * 1024}))
  ` }, bundle: true, write: false, platform: 'node', format: 'esm' })
  const { size, count, rss } = JSON.parse(execFileSync(process.execPath, ['--input-type=module'], {
    cwd: dir, input: bundle.outputFiles[0].contents, encoding: 'utf8',
  }))
  console.log(`Streamed ${size} bytes, peak RSS ${rss} bytes`)
  expect(size).toBeGreaterThanOrEqual(300 * 1024 ** 2)
  expect(count).toBe(4800 * 3)
  expect(rss).toBeLessThan(300_000_000)
}, 120_000)

test('message keys are opaque and shared across snapshots only for the same provider, conversation and id', async () => {
  const row = claudeConversation()
  row.chat_messages[0].uuid = 'a'
  const first = await list(claudeWebEvents(stream(row), options()))
  const second = await list(claudeWebEvents(stream(row, { ...row, uuid: 'other' }), options()))
  const other = await list(chatgptEvents(stream(chatgptConversation()), options()))
  const keys = [...second, ...other].map(event => event.messageKey)
  expect(new Set(keys).size).toBe(9)
  for (const key of keys) expect(key).toMatch(/^[a-f0-9]{16,}$/)
  expect(second.slice(0, 3)).toEqual(first)
})

test('chatgpt excludes custom instructions and hidden nodes but counts edited prompts', async () => {
  const row = chatgptConversation()
  const message = row.mapping.a.message
  const mapping = {
    instructions: { message: { ...message, id: 'instructions', content: { content_type: 'user_editable_context' } } },
    hidden: { message: { ...message, id: 'hidden', metadata: { is_visually_hidden_from_conversation: true } } },
    ...row.mapping,
    edit: { message: { ...message, id: 'edit' } },
  }
  const opts = { ...options(), includeText: true }
  const events = await list(chatgptEvents(stream({ ...row, mapping }), opts))
  expect(events.map(e => e.kind)).toEqual(['prompt', 'assistant', 'assistant', 'prompt'])
  expect(events[0].title).toBe(row.title)
  expect(opts.onWarn).not.toHaveBeenCalled()
})

test('strips a leading UTF-8 BOM split across bare JSON chunks', async () => {
  const json = JSON.stringify([claudeConversation()])
  const input = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const byte of strToU8('\uFEFF' + json)) controller.enqueue(Uint8Array.of(byte))
      controller.close()
    },
  })
  const { conversations } = await openExport(input)
  expect(new Uint8Array(await new Response(conversations).arrayBuffer())).toEqual(strToU8(json))
  expect(await list(claudeWebEvents(new Blob(['\uFEFF', json]), options()))).toHaveLength(3)
})

test('caps inflated JSON across rows and bounds each row before parsing', async () => {
  const row = { mapping: {}, text: '🌸"}],['.repeat(2000) }
  const size = strToU8(JSON.stringify(row)).length
  const file = new Blob([exportZip([row, row]).slice().buffer])
  async function read(totalBytes: number, rowBytes: number) {
    const { conversations } = await openExport(file, { totalBytes, rowBytes })
    return new Response(conversations).json()
  }
  const total = size * 2 + 3
  expect(await read(total, size)).toEqual([row, row])
  await expect(read(total - 1, size)).rejects.toThrow(/conversations.json exceeds/)
  await expect(read(total, size - 1)).rejects.toThrow(/Conversation exceeds/)
})

test('limits rows even before detection finds the provider', async () => {
  const file = new Blob([JSON.stringify([{ text: 'x'.repeat(10000), mapping: {} }])])
  await expect(openExport(file, { rowBytes: 9000 })).rejects.toThrow(/Conversation exceeds/)
})

test('bounds detection replay and direct source parsing at the production limit', async () => {
  const block = strToU8(' '.repeat(64 * 1024))
  function padded(prefix: string, suffix: string) {
    let count = 0
    return new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(strToU8(prefix)) },
      pull(controller) {
        if (count++ < 1024) controller.enqueue(block)
        else {
          controller.enqueue(strToU8(suffix))
          controller.close()
        }
      },
    })
  }
  await expect.soft(openExport(padded(' ', '[{"mapping":{}}]'))).rejects.toThrow(/Unrecognized web export in first 64 MiB/)
  await expect(list(chatgptEvents(padded('[{', '"mapping":{}}]'), options()))).rejects.toThrow('Conversation exceeds 67108864 bytes')
}, 15000)
