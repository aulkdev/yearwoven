import snapshot from './pricing.json' with { type: 'json' }
import type { Tokens } from './types.js'

// Rates in USD per million tokens.
export type Price = Tokens & { match: string; source: string }
export type PricingTable = { asOf: string; models: Price[] }

// Standard short-context rates and short cache writes (Claude 5m, OpenAI 30m).
export const defaultPricing: PricingTable = snapshot

export function priceFor(model: string, t: PricingTable): Price | undefined {
  return t.models.find(row => new RegExp(row.match, 'i').test(model))
}

export function costUsd(tokens: Tokens, p: Price): number {
  return (tokens.input * p.input + tokens.output * p.output +
    tokens.cacheWrite * p.cacheWrite + tokens.cacheRead * p.cacheRead) / 1_000_000
}
