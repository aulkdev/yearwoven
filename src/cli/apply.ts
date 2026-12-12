import { mkdir, open } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { applyEnrichment, enrichmentLimit, parseEnrichment } from '../core/enrichment.js'
import { claudeCodeEvents, type SourceOpts } from '../core/sources/claude-code.js'
import { codexEvents } from '../core/sources/codex.js'
import { countTopics } from '../core/topics.js'
import type { Args } from './args.js'
import { fromStats } from './build.js'
import { identities } from './digest.js'
import { collectPath } from './paths.js'

async function readEnrichment(path: string) {
  const file = await open(path, 'r')
  try {
    const bytes = Buffer.alloc(enrichmentLimit + 1)
    let size = 0
    while (size < bytes.length) {
      const { bytesRead } = await file.read(bytes, size, bytes.length - size)
      if (!bytesRead) break
      size += bytesRead
    }
    if (size > enrichmentLimit) throw new Error('Enrichment exceeds 256 KB')
    return bytes.toString('utf8', 0, size)
  } finally {
    await file.close()
  }
}

export async function apply({ enrichment, stats, out }: Extract<Args, { command: 'apply' }>) {
  const raw = await readEnrichment(enrichment)
  const book = await fromStats(stats)
  const { year } = book.meta
  const paths = new Map<object, string>()
  const { value, dropped } = parseEnrichment(raw, year, paths)
  const guard = { projectLabels: [], extraTerms: await identities() }
  const guarded = applyEnrichment(book.stats, value, guard, dropped, paths)
  let warnings = 0
  const opts: SourceOpts = {
    year, includeText: true, labels: new Map(), onWarn: () => warnings++, onCoverage: () => {},
  }
  async function* events() {
    yield* claudeCodeEvents(join(homedir(), '.claude'), opts)
    yield* codexEvents(join(homedir(), '.codex'), opts)
  }
  book.enrichment = await countTopics(guarded, events())

  const path = out ?? join(dirname(stats[0] ?? collectPath(year)), 'yearbook.json')
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const file = await open(path, 'w', 0o600)
  try {
    await file.chmod(0o600)
    await file.writeFile(JSON.stringify(book) + '\n')
  } finally {
    await file.close()
  }
  if (warnings) console.error('Source warnings: ' + warnings)
  for (const { path, reason } of dropped) console.error('Dropped ' + path + ': ' + reason)
  console.error('Wrote ' + path)
  console.error('yearwoven build --yearbook ' + (/^[\w./-]+$/.test(path) ? path : JSON.stringify(path)) + ' --open')
}
