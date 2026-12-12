// Bundle with esbuild --platform=node --format=esm --bundle and run from the repo root.
import { rm, writeFile } from 'node:fs/promises'
import { derive } from '../../src/core/derive.js'
import { defaultPricing } from '../../src/core/pricing.js'
import { claudeCodeEvents } from '../../src/core/sources/claude-code.js'
import { codexEvents } from '../../src/core/sources/codex.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'
import type { ActivityEvent, Enrichment } from '../../src/core/types.js'
import type { Yearbook } from '../../src/core/yearbook.js'
import { makeClaudeCodeFixture } from './claude-code.js'
import { makeCodexFixture } from './codex.js'

process.env.TZ = 'UTC'
const year = 2026
const sources = ['claude-code', 'codex'] as const
const generatedAt = '2026-12-31T23:59:59Z'
const events: ActivityEvent[] = []
for (const source of sources) {
  const claude = source === 'claude-code'
  const { dir, home } = claude ? await makeClaudeCodeFixture(new Date(generatedAt), false) : await makeCodexFixture(false)
  try {
    const read = claude ? claudeCodeEvents : codexEvents
    for await (const event of read(dir, {
      year, labels: new Map(), onWarn: m => { throw new Error(m) },
      onCoverage: () => { /* Coverage follows the replay dates below. */ },
    })) {
      if (event.project) events.push(event)
    }
  } finally {
    await rm(home, { recursive: true, force: true })
  }
}

function enrichment(planted: boolean): Enrichment {
  const label = planted ? 'PLANTED_TOPIC_XYZ' : 'Typography'
  const prompts = 'You hit send {stat} times.'
  const reveal = planted ? 'You shared your {stat} prompts with jane' + '@corp.com' : prompts
  return {
    schemaVersion: 1,
    topics: [{ category: 'Frontend', label, match: ['kerning'], count: 42 }],
    eras: [
      { from: '2026-01-01', to: '2026-04-30', label: { public: 'Sketching', reveal: 'First mockups' } },
      { from: '2026-05-01', to: '2026-08-31', label: { public: 'Design', reveal: label } },
      { from: '2026-09-01', to: '2026-12-31', label: { public: 'Shipping', reveal: 'Launch season' } },
    ],
    rapidFire: [
      { stat: 'prompts', line: { public: prompts, reveal } },
      { stat: 'thanks', line: { public: '{stat} thank-yous.', reveal: '{stat} thank-yous for the little things.' } },
      { stat: 'activeDays', line: { public: '{stat} days together.', reveal: '{stat} days of design.' } },
      { stat: 'sessions', line: { public: '{stat} fresh starts.', reveal: '{stat} new conversations.' } },
    ],
  }
}

for (const name of ['synthetic', 'planted']) {
  const planted = name === 'planted'
  const builder = new StatsBuilder(year, 'UTC')
  const coverage = new Map<string, { from: string; to: string; transcriptFrom: string }>()
  // Replay the generated sessions on a varied calendar, with priced models and scaled usage.
  for (let day = 1; day <= 365; day++) {
    if (day % 7 === 0 || day % 5 === 0) continue
    const projects = [planted ? 'acme-secret-client' : 'paper-kite', 'inkwell', 'lighthouse', 'bluebird']
    const project = projects[day % 9 < 5 ? 0 : 1 + day % 3]
    for (const [i, event] of events.entries()) {
      if (event.source === 'codex' && day % 3 === 0) continue
      const ts = Date.UTC(year, 0, day, (day * day % 17) + 5, i * (day < 180 ? 1 : 2))
      const date = new Date(ts).toISOString().slice(0, 10)
      const span = coverage.get(event.source)
      if (span) span.to = date
      else coverage.set(event.source, { from: date, to: date, transcriptFrom: date })
      const tokens = event.tokens && {
        input: event.tokens.input * 1000, output: event.tokens.output * 1000,
        cacheRead: event.tokens.cacheRead * 1000, cacheWrite: event.tokens.cacheWrite * 1000,
      }
      builder.add({
        ...event, ts, project, tokens, sessionKey: day + ':' + event.sessionKey,
        messageKey: event.messageKey && day + ':' + event.messageKey,
        model: event.model && (event.source === 'codex' ? 'gpt-5.4' : 'claude-opus-4-6'),
      })
    }
  }
  for (const source of sources) builder.setCoverage(source, coverage.get(source)!)
  const stats = derive(builder.result(), defaultPricing)
  const book: Yearbook = {
    kind: 'yearwoven.yearbook', schemaVersion: 1,
    meta: { year, generatedAt, sources: [...sources], machines: 1, tool: 'fixture', coverage: stats.coverage, timeZone: 'UTC' },
    stats, enrichment: enrichment(planted),
  }
  // The prescribed synthetic contact is decoded by JSON.parse. Keep literal addresses out of tracked files.
  await writeFile('fixtures/yearbook.' + name + '.json', JSON.stringify(book, null, 2).replaceAll('@', '\\u0040') + '\n')
}
