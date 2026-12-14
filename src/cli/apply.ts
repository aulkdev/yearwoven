import { mkdir, open } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { applyEnrichment, enrichmentLimit, parseEnrichment } from '../core/enrichment.js'
import { claudeCodeEvents, type SourceOpts } from '../core/sources/claude-code.js'
import { codexEvents } from '../core/sources/codex.js'
import { countTopics } from '../core/topics.js'
import type { Args } from './args.js'
import { loadStats } from './build.js'
import { discoverRoots, identities } from './digest.js'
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

function hint(reason: string) {
  if (reason === 'truncated') return 'shorten the Reveal label to 48 characters'
  if (reason === 'invalid category') return 'remove braces and numbers from the category'
  if (reason === 'sensitive category') return 'use Personal or omit this topic'
  if (reason === 'counted locally') return 'remove count and supply only keywords'
  if (reason === 'duplicate stat') return 'choose a different available stat'
  if (reason.includes('stat') || reason.includes('placeholder')) return 'use an available {statKey} matching the declared stat'
  if (reason.includes('keyword')) return 'supply 1–12 keywords of 3–48 characters'
  if (reason.includes('era') || reason.includes('year')) return 'use non-overlapping ISO dates in the digest year'
  if (reason.startsWith('ignored')) return 'reduce the list to the indicated limit'
  if (reason.startsWith('expected')) return 'match the field type and limits in ENRICHMENT.md'
  return 'use broader public wording without identifiers'
}

export async function apply({ enrichment, year: requested, showTerms, stats, out, claudeDir = join(homedir(), '.claude'),
  codexDir = join(homedir(), '.codex') }: Extract<Args, { command: 'apply' }>) {
  const raw = await readEnrichment(enrichment)
  // Stats diagnostics can include paths. Hold them until identity lookup succeeds.
  const messages: string[] = []
  const { book, sessions } = await loadStats(stats, requested, message => messages.push(message))
  const { year } = book.meta
  const paths = new Map<object, string>()
  const { value, dropped, totals } = parseEnrichment(raw, year, paths)
  const labels = new Map<string, string>()
  const roots = await discoverRoots(claudeDir, codexDir, year, labels)
  const guard = { projectLabels: [], extraTerms: await identities(roots.repos.keys()) }
  for (const message of messages) console.error(message)
  // Keep matched terms out of serializable validation results and the yearbook.
  const terms = new Map<string, string>()
  const guarded = applyEnrichment(book.stats, value, guard, dropped, paths, !showTerms ? undefined : (path, term) =>
    terms.set(path, guard.extraTerms.includes(term) ? '[your git identity]'
      : term.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')))
  let warnings = 0
  const opts: SourceOpts = {
    year, includeText: true, labels, onWarn: () => warnings++, onCoverage: () => {},
  }
  async function* localEvents() {
    yield* claudeCodeEvents(claudeDir, opts)
    yield* codexEvents(codexDir, opts)
  }
  async function* events() {
    for await (const event of localEvents()) {
      const session = sessions[event.sessionKey]
      if (session?.prompts && session.source === event.source && session.first <= event.ts && event.ts <= session.last)
        yield event
    }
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
  for (const { path, reason } of dropped) {
    const term = terms.get(path)
    const detail = reason === 'project' ? 'public line matches project label'
      : reason === 'topic' ? 'public line matches private term' : reason
    const action = reason === 'truncated' ? 'Adjusted' : 'Dropped'
    console.error(`${action} ${path}: ${detail}${term ? " '" + term + "'" : ''}. Hint: ${hint(reason)}`)
  }
  const { topics, eras, rapidFire } = guarded
  const broad = rapidFire.filter(f => f.line.public).length
  const fallbacks = (['title', 'bigOne', 'growth'] as const).filter(key =>
    !guarded[key] || dropped.some(d => d.path.startsWith(key + '.')))
  console.error(`Topics kept ${topics.length}/${totals.topics}. Eras kept ${eras.length}/${totals.eras}.`)
  if (topics.length) console.error('Topic matches: ' + book.enrichment.topics.map(t => t.count).join(', '))
  console.error(`Rapid-fire: ${broad} public, ${rapidFire.length - broad} reveal-only, ${totals.rapidFire - rapidFire.length} dropped`)
  console.error('Fallbacks: ' + (fallbacks.join(', ') || 'none'))
  console.error('Wrote ' + path)
  console.error('yearwoven build --yearbook ' + (/^[\w./-]+$/.test(path) ? path : JSON.stringify(path)) + ' --open')
}
