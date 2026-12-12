import type { PhraseKey } from './types.js'

const patterns: Record<PhraseKey, RegExp> = {
  thanks: /\b(?:thanks|thank\s+you|ty)\b/gi,
  please: /\b(?:please|pls)\b/gi,
  sorry: /\bsorry\b/gi,
  wait: /\bwait\b/gi,
  perfect: /\bperfect\b/gi,
  wtf: /\bwtf\b/gi,
  lgtm: /\blgtm\b/gi,
  again: /\bagain\b/gi,
}

export const phraseKeys = Object.keys(patterns) as PhraseKey[]

export function countPhrases(text: string): Partial<Record<PhraseKey, number>> {
  const prose = text.split('```').filter((_, i) => i % 2 === 0).join(' ')
  const hits: Partial<Record<PhraseKey, number>> = {}
  for (const key of phraseKeys) {
    const count = prose.match(patterns[key])?.length
    if (count) hits[key] = count
  }
  return hits
}
