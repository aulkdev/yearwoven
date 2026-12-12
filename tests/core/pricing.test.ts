import { expect, test } from 'vitest'
import { costUsd, priceFor, type PricingTable } from '../../src/core/pricing.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'
import { derive } from '../../src/core/derive.js'

const row = { match: '^demo', input: 1, output: 2, cacheWrite: 3, cacheRead: 4, source: 'fixture' }
const table: PricingTable = { asOf: '2026-01-01', models: [row, { ...row, match: 'demo', input: 99 }] }
const tokens = { input: 1000000, output: 2000000, cacheWrite: 3000000, cacheRead: 4000000 }

test('first matching regex wins and rates are per million tokens', () => {
  expect(priceFor('DEMO-a', table)).toBe(row)
  expect(priceFor('missing', table)).toBeUndefined()
  expect(costUsd(tokens, row)).toBe(30)
})

test('prices each source and project independently and retains unpriced tokens', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const source of ['codex', 'claude-code'] as const) {
    for (const model of ['demo', 'missing'])
      b.add({ source, sessionKey: source, ts: Date.UTC(2026, 1), kind: 'assistant', project: source, model, tokens })
  }
  const s = derive(JSON.parse(JSON.stringify(b.result())), table)
  expect(s.cost).toMatchObject({
    usd: 60, asOf: table.asOf, byModel: { demo: 60 }, unpriced: ['missing'],
    bySource: { codex: 30, 'claude-code': 30 }, byProject: { codex: 30, 'claude-code': 30 },
  })
  expect(s.tokens.total).toBe(40000000)
  expect(s.projects.map(p => p.costUsd)).toEqual([30, 30])
})
