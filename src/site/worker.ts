import { derive } from '../core/derive.js'
import { buildDigest } from '../core/digest.js'
import { applyEnrichment, parseEnrichment, type Drop } from '../core/enrichment.js'
import { mergeStatsFiles } from '../core/merge.js'
import { parseStatsFile, type StatsFile } from '../core/parse-stats.js'
import { defaultPricing } from '../core/pricing.js'
import { chatgptEvents } from '../core/sources/chatgpt.js'
import { claudeWebEvents } from '../core/sources/claude-web.js'
import { openExport } from '../core/sources/zip.js'
import { StatsBuilder } from '../core/stats-builder.js'
import { countTopics } from '../core/topics.js'
import type { ActivityEvent, Coverage, SourceId } from '../core/types.js'
import type { Yearbook } from '../core/yearbook.js'

export type Request = { type: 'read'; files: File[]; year: number } | { type: 'digest' } | { type: 'apply'; answer: string }
export type Reply =
  | { type: 'progress'; bytes: number; total: number }
  | { type: 'ready'; book: Yearbook }
  | { type: 'digest'; text: string }
  | { type: 'applied'; book: Yearbook; dropped: Drop[] }
  | { type: 'error'; message: string }

const send = (reply: Reply) => self.postMessage(reply)
// Overlapping exports share salted message keys. Retain one first line per
// prompt, never assistant responses, attachments or the original archive.
const prompts = new Map<string, ActivityEvent>()
async function* events() { yield* prompts.values() }

async function read(files: File[], year: number): Promise<Yearbook> {
  const builder = new StatsBuilder(year, Intl.DateTimeFormat().resolvedOptions().timeZone)
  const inputs: Pick<StatsFile, 'raw' | 'machine'>[] = []
  const ranges = new Map<SourceId, Coverage>()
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
    if (/\.json$/i.test(file.name) && !/^conversations\.json$/i.test(file.name)) {
      const stats = parseStatsFile(JSON.parse(await file.text()))
      if (stats.raw.year !== year) throw new Error('year')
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
      year, includeText: true, labels: new Map(),
      onWarn: message => builder.warn(message),
      onCoverage({ from, to }) {
        const previous = ranges.get(kind)
        const range = {
          from: previous && previous.from < from ? previous.from : from,
          to: previous && previous.to > to ? previous.to : to,
        }
        ranges.set(kind, range)
        builder.setCoverage(kind, range)
      },
    })) {
      builder.add(event)
      if (event.kind === 'prompt' && (event.text || event.title) && !prompts.has(event.messageKey))
        prompts.set(event.messageKey, event)
    }
  }
  // The ZIP reader may finish before trailing attachments. Report actual bytes read.
  if (bytes < total) progress(0, true)
  if (ranges.size) inputs.unshift({ raw: builder.result(), machine: 'browser' })
  if (!inputs.length) throw new Error('empty')
  const raw = mergeStatsFiles(inputs)
  const stats = derive(raw, defaultPricing)
  if (!stats.sessions && !stats.prompts && !stats.commits.count) throw new Error('empty')
  return {
    kind: 'yearwoven.yearbook', schemaVersion: 1, stats,
    meta: {
      year, generatedAt: new Date().toISOString(), sources: Object.keys(stats.coverage) as SourceId[],
      machines: new Set(inputs.map(input => input.machine)).size, tool: 'yearwoven',
      coverage: stats.coverage, timeZone: raw.timeZone,
    },
  }
}

let book: Yearbook
self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    if (data.type === 'read') {
      book = await read(data.files, data.year)
      send({ type: 'ready', book })
    } else if (data.type === 'digest') {
      const { year } = book.meta
      const digest = await buildDigest(events(), 'web', year, { year, stats: book.stats })
      send({ type: 'digest', text: JSON.stringify(digest) })
    } else {
      const paths = new Map<object, string>()
      const { value, dropped } = parseEnrichment(data.answer, book.meta.year, paths)
      const guarded = applyEnrichment(book.stats, value, { projectLabels: [], extraTerms: [] }, dropped, paths)
      const enrichment = await countTopics(guarded, events())
      send({ type: 'applied', book: { ...book, enrichment }, dropped })
    }
  } catch (error) {
    // Parser exceptions may contain private input. Only send our own recovery copy.
    const reason = error instanceof Error ? error.message : ''
    const message = data.type === 'apply' ? 'Paste the complete JSON answer with schemaVersion 1, up to 256 KB.'
      : data.type === 'digest' ? 'Could not prepare excerpts. Close this window and try again.'
      : reason === 'year' ? 'Choose the same year as your stats file.'
      : reason === 'empty' ? 'No activity found for this year. Choose another year or export.'
      : 'Could not read the files. Choose the original export zip or a yearwoven stats.json file.'
    send({ type: 'error', message })
  }
}
