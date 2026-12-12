import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import type { Yearbook } from '../../src/core/yearbook.js'
import { buildStory } from '../../src/viewer/story.js'
import { arts } from '../../src/viewer/woven/arts.js'

const yearbook: Yearbook = JSON.parse(readFileSync('fixtures/yearbook.synthetic.json', 'utf8'))
yearbook.meta.sources.push('chatgpt')
yearbook.stats.bySource.chatgpt.sessions = 1

test('every SceneId has a Scene with a calm rect inside the 1080 safe area (64px margin)', () => {
  for (const mode of ['public', 'reveal'] as const) {
    const cards = buildStory(yearbook, { mode, showCost: true, hiddenTopics: [], hiddenProjects: [] })
    expect([...new Set(cards.map(c => c.scene.id))]).toEqual([
      'cover', 'showingUp', 'rhythm', 'eras', 'built', 'explored', 'bigOne', 'rapidFire',
      'crew', 'fuel', 'growth', 'badges', 'title', 'summary',
    ])
    expect(cards.filter(c => c.vm.id === 'rapidFire').map(c => c.scene.holdMs)).toEqual([1600, 1300, 1100, 1000])
    for (const { scene, vm } of cards) {
      expect(scene.id).toBe(vm.id)
      const grid = arts[scene.art](vm, 1080)
      const { x, y, w, h } = grid.calm
      expect(Math.min(x, y, 1080 - x - w, 1080 - y - h)).toBeGreaterThanOrEqual(64)
      const ink = grid.cells.filter(c => c.on)
      expect(ink.length, vm.id).toBeGreaterThan(0)
      expect(ink.every(c => c.x < x || c.x > x + w || c.y < y || c.y > y + h)).toBe(true)
    }
  }
})

test('the biggest day gets a distinct ray even if no cell centre lands on it', () => {
  const card = buildStory(yearbook, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const grid = arts.fingerprint(card.vm, 1080)
  expect(grid.cells.filter(c => c.on && c.ink !== 12).length).toBeGreaterThan(2)
})

test('the burst can expand to six different cards without changing the last hold', () => {
  const book = structuredClone(yearbook)
  const facts = book.enrichment!.rapidFire
  facts.push(facts[0], facts[1])
  const cards = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: false })
  expect(cards.filter(c => c.vm.id === 'rapidFire').map(c => c.scene.holdMs))
    .toEqual([1600, 1300, 1100, 1000, 1000, 1000])
  expect(cards.at(-1)?.scene.holdMs).toBe(Infinity)
})

test('a year without enrichment skips eras and still has four fallback facts and a title', () => {
  const book = { ...yearbook, enrichment: undefined }
  const cards = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
  expect(cards.find(c => c.scene.id === 'eras')).toBeUndefined()
  const facts = cards.filter(c => c.scene.id === 'rapidFire')
  expect(facts).toHaveLength(4)
  expect(facts[0].vm.texts.line).toContain('thanks')
  expect(cards.find(c => c.scene.id === 'title')?.vm.texts.title).toContain('Dawn')
})
