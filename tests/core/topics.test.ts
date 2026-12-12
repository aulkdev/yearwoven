import { expect, test } from 'vitest'
import { countTopics } from '../../src/core/topics.js'
import type { ActivityEvent, Enrichment } from '../../src/core/types.js'

test('dog matches Dogs? and dog-friendly once per session, never dogma', async () => {
  const input: Enrichment = {
    schemaVersion: 1, eras: [], rapidFire: [],
    topics: [
      { category: 'Animals', label: 'Pets', match: ['dog', 'puppy'], count: 99 },
      { category: 'Code', label: 'Languages', match: ['c++'] },
    ],
  }
  async function* events(): AsyncIterable<ActivityEvent> {
    for (const [sessionKey, text] of [
      ['a', 'Dogs?'], ['b', 'dog-friendly C++'], ['c', 'dogma'], ['h', 'puppy dog'], ['h', 'dog again'],
      ['d', 'hotdog'], ['e', 'dogsitting'], ['f', 'cccc'], ['g', 'édog'],
    ]) yield { source: 'codex', kind: 'prompt', ts: 0, sessionKey, text }
  }
  const counted = await countTopics(input, events())
  expect(counted.topics.map(t => t.count)).toEqual([3, 1])
  expect(JSON.stringify(counted)).not.toContain('friendly')
  expect(input.topics[0].count).toBe(99)
})
