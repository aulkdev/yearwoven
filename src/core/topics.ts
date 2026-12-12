import type { ActivityEvent, Enrichment } from './types.js'

function matcher(keywords: string[]) {
  const literals = keywords.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-\s]+/g, '[-\\s]+'))
  // Hyphens and punctuation separate words. Keep accents and combining marks inside words.
  const word = String.raw`[\p{L}\p{M}\p{N}_]`
  return new RegExp(`(?<!${word})(?:${literals.join('|')})(?:es|s)?(?!${word})`, 'iu')
}

export async function countTopics(e: Enrichment, events: AsyncIterable<ActivityEvent>): Promise<Enrichment> {
  const topics = e.topics.map(topic => ({ ...topic, count: 0 }))
  if (!topics.length) return { ...e, topics }
  const categories = new Map<string, Set<string>>()
  const counters = topics.map(topic => ({ topic, pattern: matcher(topic.match), seen: new Set<string>() }))
  for await (const event of events) {
    if (event.kind !== 'prompt') continue
    for (const { topic, pattern, seen } of counters) {
      if (seen.has(event.sessionKey)) continue
      if (!pattern.test(event.text ?? '') && !pattern.test(event.title ?? '')) continue
      seen.add(event.sessionKey)
      topic.count++
      const keys = categories.get(topic.category) ?? new Set<string>()
      keys.add(event.sessionKey)
      categories.set(topic.category, keys)
    }
  }
  const categoryCounts = Object.fromEntries([...categories].map(([category, keys]) => [category, keys.size]))
  return { ...e, topics, categoryCounts }
}
