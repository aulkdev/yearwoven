import snapshot from './pricing.json' with { type: 'json' }
import type { TokenCounts, Tokens } from './types.js'

// Rates in USD per million tokens.
export type Price = TokenCounts & { match: string; source: string; longContextMultiplier?: number }
export type PricingTable = { asOf: string; models: Price[] }

// Base rates use short cache writes (Claude 5m, OpenAI 30m).
export const defaultPricing: PricingTable = snapshot

export function priceFor(model: string, t: PricingTable): Price | undefined {
  return t.models.find(row => new RegExp(row.match, 'i').test(model))
}

export function costUsd(tokens: Tokens, p: Price): number {
  function base(t: TokenCounts) {
    // Claude one-hour writes cost twice the input rate and are included in cacheWrite.
    const hour = t.cacheWrite1h ?? 0
    return t.input * p.input + t.output * p.output + t.cacheRead * p.cacheRead
      + (t.cacheWrite - hour) * p.cacheWrite + hour * 2 * p.input
  }
  const premium = tokens.longContext && p.longContextMultiplier
    ? base(tokens.longContext) * (p.longContextMultiplier - 1) : 0
  return (base(tokens) + premium) / 1_000_000
}
