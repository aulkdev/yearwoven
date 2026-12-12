import { expect, test } from 'vitest'
import { costUsd, defaultPricing, priceFor, type PricingTable } from '../../src/core/pricing.js'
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

test('the published pricing snapshot has a calendar date and verifiable rates', () => {
  const { asOf, models } = defaultPricing
  expect(asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(new Date(asOf).toISOString().slice(0, 10)).toBe(asOf)
  for (const row of models) {
    expect(row.match).toMatch(/^\^.*\$$/)
    expect(() => new RegExp(row.match, 'i')).not.toThrow()
    for (const rate of [row.input, row.output, row.cacheWrite, row.cacheRead]) {
      expect(Number.isFinite(rate)).toBe(true)
      expect(rate).toBeGreaterThanOrEqual(0)
    }
    const url = new URL(row.source)
    expect(url.protocol).toBe('https:')
    expect(url.hostname).toMatch(/(^|\.)(anthropic|claude|openai)\.com$/)
    expect(url.pathname).toMatch(/\/(docs|pricing)(\/|$)/)
  }
})

test('observed API models resolve to the published per-million rates', () => {
  const rates = {
    'claude-fable-5': [10, 50, 12.5, 1],
    'claude-haiku-4-5-20251001': [1, 5, 1.25, 0.1],
    'claude-haiku-5-5': [0.1, 0.5, 0.125, 0.01],
    'claude-mythos-5-2': [8, 40, 10, 0.2],
    'claude-opus-4-6': [5, 25, 6.25, 0.5],
    'claude-opus-4-7': [5, 25, 6.25, 0.5],
    'claude-opus-4-8': [5, 25, 6.25, 0.5],
    'claude-opus-5-5': [4, 20, 5, 0.2],
    'claude-sonnet-4-5-20250929': [3, 15, 3.75, 0.3],
    'claude-sonnet-4-6': [3, 15, 3.75, 0.3],
    'claude-sonnet-5-5': [2, 10, 2.5, 0.1],
    'gpt-5.3-codex': [1.75, 14, 0, 0.175],
    'gpt-5.4': [2.5, 15, 0, 0.25],
    'gpt-5.5': [5, 30, 0, 0.5],
    'gpt-5.6-luna': [0.2, 1.2, 0.25, 0.02],
    'gpt-5.6-sol': [5, 30, 6.25, 0.5],
    'gpt-5.6-terra': [2, 12, 2.5, 0.2],
    'gpt-6-astra': [10, 50, 12.5, 1],
    'gpt-6.1-sol': [2, 10, 2.5, 0.1],
    'gpt-6.2-astra': [8, 40, 10, 0.4],
    'gpt-6.3-astra': [8, 40, 10, 0.4],
  }
  for (const [model, [input, output, cacheWrite, cacheRead]] of Object.entries(rates))
    expect(priceFor(model, defaultPricing), model).toMatchObject({ input, output, cacheWrite, cacheRead })
})

test('unlisted IDs, placeholders and local models stay unpriced', () => {
  for (const model of [
    '<synthetic>', 'codex-auto-review', 'gpt-5.4-codex', 'nvidia/nemotron-3-nano',
    'ollama/gpt-5.4', 'claude-opus-5:latest', 'gpt-5x4', 'claude-sonnet-5-9',
  ])
    expect(priceFor(model, defaultPricing), model).toBeUndefined()
})
