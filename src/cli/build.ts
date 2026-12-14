import { chmod, mkdir, readFile, realpath, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { hasPublicWording, publicPayload, type PublicPayload } from '../core/viewmodel.js'
import { derive } from '../core/derive.js'
import { writePrivate } from '../core/stats-file.js'
import { mergeStatsWithMachines, overlapNote } from '../core/merge.js'
import { defaultPricing } from '../core/pricing.js'
import { parseYearbook, type Yearbook } from '../core/yearbook.js'
import { defaultYear, type Args } from './args.js'
import { identities } from './digest.js'
import { readStatsInput } from './merge.js'
import { collectPath, displayPath } from './paths.js'
import { openStory } from './serve.js'

async function readYearbook(path: string): Promise<Yearbook> {
  const text = await readFile(path, 'utf8')
  let book: unknown
  try {
    book = JSON.parse(text)
  } catch (error) {
    throw new Error(`Invalid JSON in ${displayPath(path)}`, { cause: error })
  }
  return parseYearbook(book)
}

export async function loadStats(paths: string[], year?: number, report: (message: string) => void = console.error) {
  const collectYear = paths.length ? undefined : year ?? defaultYear()
  if (collectYear !== undefined) {
    paths = [collectPath(collectYear)]
    report('Using default stats file: ' + displayPath(paths[0]))
  }
  const files = await Promise.all(paths.map(path => readStatsInput(path, collectYear)))
  const { raw, machines } = mergeStatsWithMachines(files)
  if (year && year !== raw.year) throw new Error('Stats year does not match --year')
  if (raw.overlap) report(overlapNote)
  const stats = derive(raw, defaultPricing)
  const sources = Object.keys(stats.coverage) as Yearbook['meta']['sources']
  const book: Yearbook = {
    kind: 'yearwoven.yearbook', schemaVersion: 1, stats,
    meta: {
      year: raw.year, generatedAt: new Date().toISOString(), sources, machines: machines.length,
      ...(raw.overlap && { overlap: true }), tool: 'yearwoven', coverage: stats.coverage, timeZone: raw.timeZone,
    },
  }
  return { book: parseYearbook(book), sessions: raw.sessions }
}


async function render(book: Yearbook | PublicPayload) {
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
  if (book.kind === 'yearwoven.public' && (!('stats' in book) || !book.stats.cost))
    template = template.replace(/<label><input id="cost"[^>]*> Show cost<\/label>/, '')
  const json = JSON.stringify(book).replaceAll('<', '\\u003c')
    .replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029')
    .replaceAll('__YEARBOOK__', '\\u005f_YEARBOOK__')
  const html = template.replace('__YEARBOOK__', () => json)
  if (html === template || html.includes('__YEARBOOK__'))
    throw new Error('Expected exactly one __YEARBOOK__ placeholder in viewer.html. Please run pnpm build')
  return html
}

type BuildOptions = Omit<Extract<Args, { command: 'build' }>, 'command' | 'out' | 'yearbook' | 'year'> & {
  year?: number
  out?: string
  yearbook?: string
}

export async function build({ stats, year, yearbook, publicOnly, noCost, out = './yearwoven-out', open, host, port }: BuildOptions) {
  const book = yearbook ? await readYearbook(yearbook) : (await loadStats(stats, year)).book
  if (year && book.meta.year !== year) throw new Error('Yearbook year does not match --year')
  const names = publicOnly && hasPublicWording(book, noCost) ? await identities() : []
  const html = await render(publicOnly ? publicPayload(book, names, noCost) : book)
  const path = join(out, 'index.html')
  // Use the same normalized destination for creation, writing and serving.
  out = dirname(path)
  await mkdir(dirname(out), { recursive: true, mode: 0o700 })
  let created = false
  try {
    await mkdir(out, { mode: 0o700 })
    created = true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || !(await stat(out)).isDirectory()) throw error
  }
  if (process.platform !== 'win32' && (created || basename(await realpath(out)) === 'yearwoven-out'))
    await chmod(out, 0o700)
  await writePrivate(path, html)
  console.error('Wrote ' + displayPath(path))
  if (publicOnly) console.error('This page is meant for hosting. Review it before publishing.')
  else console.error("This folder contains personal stats. Don't share it. Share the PNGs instead.")
  if (open) await openStory(out, host, port)
}
