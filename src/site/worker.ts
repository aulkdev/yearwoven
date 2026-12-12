import { derive } from '../core/derive.js'
import { buildDigest, type Digest } from '../core/digest.js'
import { applyEnrichment, parseEnrichment, type Drop } from '../core/enrichment.js'
import { mergeStatsFiles, machineIds } from '../core/merge.js'
import { parseStatsFile, type StatsFile } from '../core/parse-stats.js'
import { defaultPricing } from '../core/pricing.js'
import { chatgptEvents } from '../core/sources/chatgpt.js'
import { claudeWebEvents } from '../core/sources/claude-web.js'
import { openExport } from '../core/sources/zip.js'
import { StatsBuilder } from '../core/stats-builder.js'
import { countTopics } from '../core/topics.js'
import type { ActivityEvent, Coverage, SourceId } from '../core/types.js'
import { parseYearbook, type Yearbook } from '../core/yearbook.js'

export type Request = { type: 'read'; files: File[]; year?: number } | { type: 'digest' } | { type: 'apply'; answer: string }
export type Reply =
  | { type: 'progress'; bytes: number; total: number }
  | { type: 'ready'; book: Yearbook; standalone?: boolean }
  | { type: 'digest'; digest: Digest }
  | { type: 'applied'; book: Yearbook; dropped: Drop[] }
  | { type: 'error'; request: Request['type']; name: string; message: string; years?: number[]; invalid?: boolean }

const send = (reply: Reply) => self.postMessage(reply)
// Overlapping exports share salted message keys. Retain one first line per
// prompt, never assistant responses, attachments or the original archive.
const prompts = new Map<string, ActivityEvent>()
async function* events() { yield* prompts.values() }

async function read(files: File[], requested?: number): Promise<Yearbook | undefined> {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const builders = new Map<number, StatsBuilder>()
  const counts = new Map<number, number>()
  const warnings: string[] = []
  function builder(year: number) {
    if (!builders.has(year)) builders.set(year, new StatsBuilder(year, zone))
    return builders.get(year)!
  }
  const inputs: Pick<StatsFile, 'raw' | 'machine' | 'machines'>[] = []
  const ranges = new Map<string, Coverage>()
  const total = files.reduce((sum, file) => sum + file.size, 0)
  let bytes = 0
  let last = -Infinity
  function progress(size: number, done = false) {
    bytes += size
    if (done || bytes === total || performance.now() - last > 80) {
      send({ type: 'progress', bytes, total })
      last = performance.now()
    }
  }

  for (const file of files) {
    // A slice leaves the original stream untouched, including its BOM and first array entry.
    const prefix = (await file.slice(0, 4096).text()).trimStart()
    if (prefix.startsWith('{')) {
      const input: unknown = JSON.parse(await file.text())
      if (input && typeof input === 'object' && 'kind' in input && input.kind === 'yearwoven.yearbook') {
        if (files.length !== 1) throw new Error('standalone')
        const imported = parseYearbook(input)
        if (requested && requested !== imported.meta.year) throw new Error('year')
        progress(file.size)
        send({ type: 'ready', book: imported, standalone: true })
        return
      }
      const stats = parseStatsFile(input)
      if (inputs.length && inputs[0].raw.year !== stats.raw.year) throw new Error('year')
      inputs.push(stats)
      progress(file.size)
      continue
    }
    const stream = file.stream().pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        progress(chunk.byteLength)
        controller.enqueue(chunk)
      },
    }))
    const { kind, conversations } = await openExport(stream)
    const source = kind === 'claude-web' ? claudeWebEvents : chatgptEvents
    for await (const event of source(conversations, {
      year: 'all', includeText: true, labels: new Map(),
      onWarn: message => warnings.push(message),
      onCoverage({ from, to }) {
        const year = Number(from.slice(0, 4))
        const key = kind + year
        const previous = ranges.get(key)
        const range = {
          from: previous && previous.from < from ? previous.from : from,
          to: previous && previous.to > to ? previous.to : to,
        }
        ranges.set(key, range)
        builder(year).setCoverage(kind, range)
      },
    })) {
      const year = new Date(event.ts).getFullYear()
      builder(year).add(event)
      if (event.kind === 'prompt' && (event.text || event.title) && !prompts.has(event.messageKey))
        prompts.set(event.messageKey, event)
    }
  }
  // The ZIP reader may finish before trailing attachments. Report actual bytes read.
  if (bytes < total) progress(0, true)
  // The builder deduplicates messages even when the prompt has no text.
  const web = Array.from(builders.values(), b => b.result())
  for (const raw of web) {
    const count = Object.values(raw.days).reduce((sum, day) => sum + day.prompts, 0)
    if (count) counts.set(raw.year, count)
  }
  const statsYear = inputs[0]?.raw.year
  const years = statsYear === undefined ? [...counts.keys()].sort() : [statsYear]
  const year = requested ?? statsYear ?? years.reduce((best, y) =>
    counts.get(y)! >= counts.get(best)! ? y : best, years[0])
  if (!years.includes(year)) {
    send({ type: 'error', request: 'read', name: 'RangeError', years,
      message: statsYear ? 'Choose the same year as your stats file.' : 'No activity found for this year. Choose another year or export.' })
    return
  }
  const selected = web.find(raw => raw.year === year)
  if (selected) {
    selected.warnings = warnings
    inputs.unshift({ raw: selected, machine: 'browser' })
  }
  for (const [key, event] of prompts)
    if (new Date(event.ts).getFullYear() !== year) prompts.delete(key)
  const raw = mergeStatsFiles(inputs)
  const stats = derive(raw, defaultPricing)
  if (!stats.sessions && !stats.prompts && !stats.commits.count) throw new Error('empty')
  return {
    kind: 'yearwoven.yearbook', schemaVersion: 1, stats,
    meta: {
      year, generatedAt: new Date().toISOString(), sources: Object.keys(stats.coverage) as SourceId[],
      machines: machineIds(inputs).length, ...(raw.overlap && { overlap: true }), tool: 'yearwoven',
      coverage: stats.coverage, timeZone: raw.timeZone,
    },
  }
}

let book: Yearbook
self.onmessage = async ({ data }: MessageEvent<Request>) => {
  let parsed = false
  try {
    if (data.type === 'read') {
      const result = await read(data.files, data.year)
      if (!result) return
      book = parseYearbook(result)
      send({ type: 'ready', book })
    } else if (data.type === 'digest') {
      const { year } = book.meta
      const digest = await buildDigest(events(), 'web', year, { year, stats: book.stats })
      send({ type: 'digest', digest })
    } else {
      const paths = new Map<object, string>()
      const { value, dropped } = parseEnrichment(data.answer, book.meta.year, paths)
      parsed = true
      const guarded = applyEnrichment(book.stats, value, { projectLabels: [], extraTerms: [] }, dropped, paths)
      const enrichment = await countTopics(guarded, events())
      send({ type: 'applied', book: { ...book, enrichment }, dropped })
    }
  } catch (error) {
    // Parser exceptions may contain private input. Only send our own recovery copy.
    const reason = error instanceof Error ? error.message : ''
    const message = data.type === 'apply' ? parsed
      ? 'We couldn’t personalise your story. Try again with fewer topics.'
      : replyError(data.answer, reason)
      : data.type === 'digest' ? 'Could not prepare excerpts. Close this window and try again.'
      : reason === 'standalone' ? 'Open one yearbook on its own.'
      : reason === 'year' ? 'Choose the same year as your stats file.'
      : reason === 'empty' ? 'No activity found for this year. Choose another year or export.'
      : 'Could not read the files. Choose the original export zip or a yearwoven stats or yearbook file.'
    send({ type: 'error', request: data.type, message, name: error instanceof Error ? error.name : 'Error',
      invalid: data.type === 'apply' && !parsed })
  }
}

function replyError(answer: string, reason: string) {
  if (reason === 'Enrichment exceeds 256 KB')
    return 'That reply is too long. Ask for a shorter version with fewer topics and paste it again.'
  // Ignore braces in quoted text, including stat placeholders.
  let depth = 0, quoted = false
  for (let i = answer.indexOf('{'); i >= 0 && i < answer.length; i++) {
    const ch = answer[i]
    if (quoted && ch === '\\') i++
    else if (ch === '"') quoted = !quoted
    else if (!quoted && ch === '{') depth++
    else if (!quoted && ch === '}') depth--
  }
  if (depth > 0) return 'That reply looks cut off. Copy the whole reply through the last } and paste it again.'
  return "That doesn't look like the reply we asked for. Copy the AI's whole reply, from the first { to the last }, and paste it again."
}
