import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { derive } from '../core/derive.js'
import { mergeStatsFiles } from '../core/merge.js'
import { defaultPricing } from '../core/pricing.js'
import type { Yearbook } from '../core/yearbook.js'
import type { Args } from './args.js'
import { readStatsInput } from './merge.js'
import { collectPath } from './paths.js'
import { openStory } from './serve.js'

async function readYearbook(path: string): Promise<Yearbook> {
  const text = await readFile(path, 'utf8')
  let book: unknown
  try {
    book = JSON.parse(text)
  } catch (error) {
    throw new Error(`Invalid JSON in ${path}`, { cause: error })
  }
  if (!book || typeof book !== 'object' || !('kind' in book) || book.kind !== 'yearwoven.yearbook'
    || !('schemaVersion' in book) || book.schemaVersion !== 1
    || !('meta' in book) || !book.meta || typeof book.meta !== 'object' || !('year' in book.meta)
    || !('stats' in book) || !book.stats || typeof book.stats !== 'object' || !('bySource' in book.stats))
    throw new Error(`Expected a yearwoven.yearbook v1 file in ${path}`)
  return book as Yearbook
}

export async function fromStats(paths: string[]): Promise<Yearbook> {
  if (!paths.length) {
    paths = [collectPath(new Date().getFullYear())]
    console.error('Using default stats file: ' + paths[0])
  }
  const files = await Promise.all(paths.map(readStatsInput))
  const raw = mergeStatsFiles(files)
  const stats = derive(raw, defaultPricing)
  const sources = Object.keys(stats.coverage) as Yearbook['meta']['sources']
  const machines = new Set(files.map(file => file.machine)).size
  return {
    kind: 'yearwoven.yearbook', schemaVersion: 1, stats,
    meta: {
      year: raw.year, generatedAt: new Date().toISOString(), sources, machines,
      tool: 'yearwoven', coverage: stats.coverage, timeZone: raw.timeZone,
    },
  }
}

async function render(book: Yearbook) {
  const viewer = import.meta.url.endsWith('/build.ts')
    ? new URL('../../dist/viewer.html', import.meta.url)
    : new URL('./viewer.html', import.meta.url)
  let template: string
  try {
    template = await readFile(viewer, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      throw new Error('Missing viewer.html. Please run pnpm build', { cause: error })
    throw error
  }
  const json = JSON.stringify(book).replaceAll('<', '\\u003c')
    .replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029')
    .replaceAll('__YEARBOOK__', '\\u005f_YEARBOOK__')
  const html = template.replace('__YEARBOOK__', () => json)
  if (html === template || html.includes('__YEARBOOK__'))
    throw new Error('Expected exactly one __YEARBOOK__ placeholder in viewer.html. Please run pnpm build')
  return html
}

type BuildOptions = Omit<Extract<Args, { command: 'build' }>, 'command' | 'out' | 'yearbook'> & {
  out?: string
  yearbook?: string
}

export async function build({ stats, yearbook, out = './yearwoven-out', open, host, port }: BuildOptions) {
  const book = yearbook ? await readYearbook(yearbook) : await fromStats(stats)
  const html = await render(book)
  const path = join(out, 'index.html')
  await mkdir(out, { recursive: true })
  await writeFile(path, html)
  console.error('Wrote ' + path)
  console.error("This folder contains personal stats. Don't share it. Share the PNGs instead.")
  if (open) await openStory(out, host, port)
}
