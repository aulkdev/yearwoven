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

test('ink stays inside the card and the burst uses four distinct motifs and facts', () => {
  const cards = buildStory(yearbook, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
  expect(cards.find(c => c.scene.id === 'bigOne')?.scene.intro).toBe('sweep')
  const motifs = new Set<string>()
  for (const { scene, vm } of cards) {
    const { cells, cellW, cellH } = arts[scene.art](vm, 1080)
    const ink = cells.filter(c => c.on)
    expect(ink.every(c => Math.abs(c.x - 540) + cellW / 2 <= 476 &&
      Math.abs(c.y - 540) + cellH / 2 <= 476), vm.id).toBe(true)
    if (scene.id === 'rapidFire') {
      motifs.add(cells.map(c => Number(c.on)).join(''))
      expect(vm.texts.line).not.toContain('250 days')
      expect(vm.texts.kicker).toBeTruthy()
    }
  }
  expect(motifs.size).toBe(4)
})

test('chart labels, edition and evidence follow the synthetic yearbook', () => {
  const cards = buildStory(yearbook, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: false })
  const cardCopy = (id: string) => {
    const { scene, vm } = cards.find(c => c.scene.id === id)!
    return scene.copy(vm)
  }
  expect(cardCopy('showingUp').labels?.map(l => l.text).join('')).toBe('JFMAMJJASOND')
  expect(cardCopy('rhythm').labels?.map(l => l.text)).toEqual(['0', '6', '12', '18'])
  const crew = cardCopy('crew')
  expect(crew.headline).toEqual(['Claude Code 60%', 'Codex 40%'])
  expect(crew.labels?.map(l => l.ink)).toEqual(crew.inks)
  expect(cardCopy('bigOne').headline).toBe('You opened the year with 8 prompts on Jan 1')
  expect(cardCopy('fuel').headline).toEqual(['32M tokens'])
  expect(cardCopy('title').kicker).toContain('Claude + Codex edition')
  expect(cardCopy('title').details).toEqual(['Your busiest stretch was 05:00–08:00.'])
  const medals = cardCopy('badges').labels!
  expect(new Set(medals.filter(l => l.size).map(l => l.text)).size).toBe(yearbook.stats.badges.length)
  expect(medals.filter(l => !l.size).map(l => l.text)).toEqual(yearbook.stats.badges.map(b => b.name))
})
