import { WovenAnimator } from '../../src/viewer/woven/animator.js'
import { readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'
import { parseYearbook, type Yearbook } from '../../src/core/yearbook.js'
import { derive } from '../../src/core/derive.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'
import { viewport } from '../../src/viewer/layout.js'
import { buildStory, planCard, renderSquare } from '../../src/viewer/story.js'
import { arts } from '../../src/viewer/woven/arts.js'

const yearbook: Yearbook = JSON.parse(readFileSync('fixtures/yearbook.synthetic.json', 'utf8'))

test('every SceneId has a Scene with a calm rect inside the 1080 safe area (64px margin)', () => {
  for (const mode of ['public', 'reveal'] as const) {
    const cards = buildStory(yearbook, { mode, showCost: true, hiddenTopics: [], hiddenProjects: [] })
    expect([...new Set(cards.map(c => c.scene.id))]).toEqual([
      'cover', 'showingUp', 'rhythm', 'yourTop', 'eras', mode === 'public' ? 'built' : 'topProjects', 'topTopics', 'bigOne', 'rapidFire',
      'topModels', 'fuel', 'topMoves', 'growth', 'badges', 'title', 'summary',
    ])
    expect(cards.filter(c => c.vm.id === 'rapidFire').map(c => c.scene.holdMs)).toEqual(Array(4).fill(6050))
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
    .toEqual(Array(6).fill(6050))
  expect(cards.at(-1)?.scene.holdMs).toBe(8600)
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
  const fallback = buildStory({ ...yearbook, stats: { ...yearbook.stats, models: [] } },
    { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true }).find(c => c.scene.id === 'crew')!
  const crew = fallback.scene.copy(fallback.vm)
  expect(crew.headline).toEqual(['Claude Code 60%', 'Codex 40%'])
  expect(crew.labels?.map(l => l.ink)).toEqual(crew.inks)
  expect(cardCopy('bigOne').headline).toBe('Your longest session: 18 minutes.')
  expect(cardCopy('fuel').headline).toEqual(['32M tokens'])
  expect(cardCopy('title').kicker).toContain('Claude + Codex edition')
  expect(cardCopy('title').details).toEqual(['Your busiest stretch was 05:00–08:00.'])
  const medals = cardCopy('badges').labels!
  expect(new Set(medals.filter(l => l.size).map(l => l.text)).size).toBe(yearbook.stats.badges.length)
  expect(medals.filter(l => !l.size).map(l => l.text)).toEqual(yearbook.stats.badges.map(b => b.name))
})

test('intro leaves a full reading interval and each era uses prompts per calendar day', () => {
  const cards = buildStory(yearbook, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
  for (const { scene } of cards) {
    const burst = scene.id === 'rapidFire'
    expect(scene.holdMs - scene.introMs).toBe(burst ? 5500 : 6000)
    if (burst) expect(scene.introMs).toBeLessThanOrEqual(600)
  }
  expect(cards.find(c => c.vm.id === 'eras')!.vm.data.eras).toMatchObject([
    { range: 'Jan–Apr', rate: yearbook.stats.daily.slice(0, 120).reduce((a, b) => a + b) / 120 }, {}, {},
  ])
})

test('landscape, portrait and square reserve space for copy, edges and bento panels', () => {
  for (const [width, height] of [[1440, 900], [390, 844], [1080, 1080]]) {
    const view = viewport(width, height, width === height ? undefined : Math.min(width, height))
    for (const card of buildStory(yearbook, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })) {
      const { grid, labels, frames, area } = planCard(card, view)
      const { x, y, w, h } = area
      expect(Math.min(x, y, view.w - x - w, view.h - y - h), card.vm.id).toBeGreaterThanOrEqual(64)
      expect(grid.cells.filter(c => c.on).every(c =>
        c.x < x || c.x > x + w || c.y < y || c.y > y + h), card.vm.id).toBe(true)
      expect(labels.every(l => l.size >= 24 && l.x >= 64 && l.x <= view.w - 64 && l.y < view.footer), card.vm.id).toBe(true)
      if (card.vm.id === 'summary') {
        expect(frames?.map(f => f.delay)).toEqual(Array.from({ length: 10 }, (_, i) => i * 80))
        expect(new Set(frames?.map(f => f.x)).size).toBe(view.wide ? 4 : view.tall ? 2 : 3)
      }
    }
  }
})

test('renderSquare resets a non-square canvas and draws the settled summary without shell text', () => {
  const card = buildStory(yearbook, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: false }).at(-1)!
  const painted: string[] = []
  const noop = () => {}
  const ctx = {
    save: noop, restore: noop, scale: noop, fillRect: noop, beginPath: noop, roundRect: noop, fill: noop, stroke: noop,
    createPattern: () => ({}), putImageData: noop, getImageData: () => ({ data: new Uint8Array(4) }),
    measureText: (s: string) => ({ width: s.length * 12, actualBoundingBoxLeft: 0, actualBoundingBoxRight: s.length * 12,
      actualBoundingBoxAscent: 12, actualBoundingBoxDescent: 12 }),
    fillText: (s: string) => painted.push(s),
  }
  const canvas = { width: 400, height: 800, getContext: () => ctx }
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) })
  try {
    const masks: number[] = []
    for (const t of [0, 80, 81]) {
      card.scene.draw(ctx as unknown as CanvasRenderingContext2D, card.vm, t, 1080, zones => masks.push(zones.length))
    }
    // Footer only, then the hero, then the first stat panel.
    expect(masks).toEqual([3, 5, 7])
    painted.length = 0
    renderSquare(card.scene, card.vm, canvas as unknown as HTMLCanvasElement)
    expect([canvas.width, canvas.height]).toEqual([1080, 1080])
    expect(painted).toEqual(expect.arrayContaining(['The Dawn Patrol Engineer', 'Top model', 'Active days', 'Tokens', '32M', 'yearwoven']))
    expect(painted.join(' ')).not.toMatch(/API list prices|Reveal on/)
  } finally {
    vi.unstubAllGlobals()
  }
})

test('bento glyphs start in panel order and finish within the shared intro', () => {
  const { scene, vm } = buildStory(yearbook, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true }).at(-1)!
  const grid = arts[scene.art](vm, 1080)
  const animator = new WovenAnimator(grid, scene.intro, { reducedMotion: false, seed: 7919 })
  const panels = grid.cells.filter(c => c.on)
  expect([...new Set(panels.map(c => c.delay))].sort((a, b) => Number(a) - Number(b)))
    .toEqual(Array.from({ length: 10 }, (_, i) => i * 80))
  animator.frame(400, null)
  expect(panels.some(c => c.delay === 0 && c.ch !== ' ')).toBe(true)
  expect(panels.filter(c => Number(c.delay) >= 400).every(c => c.ch === ' ')).toBe(true)
  animator.frame(scene.introMs, null)
  expect(panels.every(c => c.ch !== ' ')).toBe(true)
})

test('Reveal uses accurate project units, measured sessions and factual rapid copy', () => {
  const book = structuredClone(yearbook)
  book.stats.longestSession.minutes = 30
  const cards = buildStory(book, { mode: 'reveal', hiddenTopics: [], hiddenProjects: [], showCost: true })
  const copy = (id: string) => {
    const { scene, vm } = cards.find(c => c.scene.id === id)!
    return scene.copy(vm)
  }
  expect(copy('rapidFire').headline).toBe('You hit send 1,668 times.')
  expect(copy('bigOne').headline).toBe('Your longest session: 30 minutes, in paper-kite.')
  expect(copy('topProjects').kicker).toBe('Active days')
  expect(copy('topProjects').details?.join(' ')).toContain('141 days')
  expect(copy('topProjects').details?.join(' ')).not.toContain('commits')
  expect(copy('topTopics').headline).toBe('Your top topic')
  expect(copy('topTopics').details).toContain('Typography · 42 sessions')
  expect(copy('growth').details).toEqual(['Jan 1–Mar 31 vs. Sep 30–Dec 28'])
  expect(copy('growth').labels?.map(l => l.text)).toEqual(expect.arrayContaining(['3.4', '6.8']))
})

test('two topics retain the runner-up and three use the ranked board', () => {
  const book = structuredClone(yearbook)
  const topics = book.enrichment!.topics
  const scene = () => buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: false })
    .find(c => c.scene.id === 'topTopics')!
  topics.push({ category: 'Databases', label: 'Indexes', match: [], count: 1 })
  const pair = planCard(scene(), viewport(1080, 1080))
  expect(pair.copy.headline).toBe('Your top topic')
  expect(pair.labels.map(l => l.text)).toEqual(['Frontend', '42 sessions', '02   Databases · 1 session'])
  topics.push({ category: 'Testing', label: 'Coverage', match: [], count: 3 })
  const ranked = planCard(scene(), viewport(1080, 1080))
  expect(ranked.copy.headline).toBe('Your top topics')
  expect(ranked.labels.map(l => l.text)).toContain('03')
})

test('cost-off gives the remaining space to the top move across shapes', () => {
  const card = buildStory(yearbook, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: false }).at(-1)!
  for (const [w, h] of [[1440, 900], [390, 844], [1080, 1080]]) {
    const { frames, labels } = planCard(card, viewport(w, h))
    const panel = (name: string) => frames!.find(f => f.delay === labels.find(l => l.text === name)!.delay)!
    if (w === h) expect(panel('Top move').w).toBeGreaterThan(panel('Badges').w)
    else expect(panel('Top move').w).toBeCloseTo(panel('Badges').w)
    expect(panel('Badges').w).toBeCloseTo(panel('Active days').w)
  }
})

test('public Built gives the scope of activity and growth pairs share precision', () => {
  const book = structuredClone(yearbook)
  book.stats.growth.sessionMinutes = { early: 2, late: 4.12 }
  const cards = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
  const built = cards.find(c => c.scene.id === 'built')!
  expect(built.scene.copy(built.vm).details).toContain('250 active days across 4 projects')
  const growth = cards.find(c => c.scene.id === 'growth')!
  expect(growth.scene.copy(growth.vm).labels?.filter(l => l.size).map(l => l.text))
    .toEqual(['2.0', '4.1', '0.952', '0.950', '0.61', '0.62'])
})

test('each bento texture follows its own metric and both skies follow the persona', () => {
  function textures(book: Yearbook) {
    const cards = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    const summary = cards.at(-1)!
    const { grid, frames } = planCard(summary, viewport(1080, 1080))
    const names = ['hero', ...(summary.vm.data.panels as string[][]).map(p => p[0])]
    return new Map(frames!.map(({ x, y, w, h }, i) => [names[i], grid.cells
      .filter(c => c.on && c.x >= x && c.x < x + w && c.y >= y && c.y < y + h)
      .map(c => [c.x, c.y, c.ink, c.density])]))
  }
  const baseline = textures(yearbook)
  const book = structuredClone(yearbook)
  const s = book.stats
  s.daily.fill(0)
  s.longestStreak.days = 90
  s.hours.fill(0)
  s.months.fill(0)
  s.months[4] = 100
  s.models[0].messages += 10000
  s.toolCategories.edit += 10000
  s.badges.pop()
  s.cost.bySource.codex += 10000
  s.tokens.output += 100000000
  const changed = textures(book)
  for (const [label, cells] of baseline) {
    expect(cells.length, label).toBeGreaterThan(0)
    if (label !== 'hero') expect(changed.get(label), label).not.toEqual(cells)
  }
  const skies = new Set<string>()
  for (const name of ['Dawn', 'Daylight', 'Twilight', 'Midnight']) {
    book.enrichment!.title = { text: 'The ' + name + ' Weaver', why: { public: 'A weaver', reveal: 'A weaver' } }
    skies.add(JSON.stringify(textures(book).get('hero')))
  }
  expect(skies.size).toBe(4)
  const hero = (title: string) => {
    book.enrichment!.title!.text = title
    return textures(book).get('hero')
  }
  expect(hero('The Knight of Dawn')).toEqual(hero('The Dawn Weaver'))
  expect(hero('The Yearly Day Weaver')).toEqual(hero('The Day Weaver'))
})

test('the session dial counts complete minutes, winds inward and marks measured quarters', () => {
  const book = structuredClone(yearbook)
  book.stats.longestSession = { minutes: 1872, prompts: 4, project: 'paper-kite',
    start: '2026-11-10T23:10', activity: [2, 0, 1, ...Array(94).fill(0), 1] }
  const scene = () => buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const card = scene()
  const plan = planCard(card, viewport(1080, 1080))
  expect(plan.copy.details).toContain('You opened the year with 8 prompts on Jan 1')
  expect(JSON.stringify(card.vm)).not.toContain('paper-kite')
  expect(plan.dial).toBeDefined()
  const half = arts[card.scene.art](card.vm, 540)
  expect(half.width).toBe(540)
  expect(half.calm.w).toBeCloseTo(plan.area.w / 2)
  const dial = plan.dial!
  expect(dial.knots.map(k => k.count)).toEqual([2, 1, 1])
  expect(dial.point(1440).radius).toBeLessThan(dial.point(0).radius)
  expect(dial.point(50).x).toBeCloseTo(dial.x)
  expect(dial.point(50).y).toBeLessThan(dial.y)
  const text = plan.labels.map(l => l.text)
  expect(text).toEqual(expect.arrayContaining(['23:10', '06:22', 'Your longest session']))
  delete book.stats.longestSession.start
  delete book.stats.longestSession.activity
  const legacy = planCard(scene(), viewport(1080, 1080))
  expect(legacy.dial!.knots).toEqual([])
  expect(legacy.labels.some(l => l.text.includes(':'))).toBe(false)
})

test('fuel details include the full dollar gap and explanation in Reveal only', () => {
  const book = structuredClone(yearbook)
  book.stats.cost.usd = 26000
  book.stats.cost.byModel = { small: 8.5, large: 25991.5 }
  book.stats.projects.forEach((p, i) => { p.costUsd = book.stats.cost.byProject[p.label] = [1000, 7000, 3000, 2000][i] })
  const fuel = (mode: 'public' | 'reveal') => buildStory(book, { mode, hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'fuel')!
  const { scene, vm } = fuel('reveal')
  expect(scene.copy(vm).details).toEqual([
    '≈ $26,000 of compute at API list prices', 'Top projects', 'bluebird · $7,000', 'inkwell · $3,000', 'lighthouse · $2,000',
    'Not linked to a project · $13,000', 'Top models', 'large · $25,992', 'small · $8.50',
  ])
  expect(vm.coverageNote).toBe('Project costs only cover detailed transcripts (Claude Code keeps 30 days by default)')
  expect(scene.copy(fuel('public').vm).details).toEqual(['≈ $26,000 of compute at API list prices'])
})

test('tokens fit alongside every summary tile in both modes with either cost setting', () => {
  const book = structuredClone(yearbook)
  book.stats.tokens.total = 2100000000
  for (const mode of ['public', 'reveal'] as const) for (const showCost of [true, false]) {
    const card = buildStory(book, { mode, showCost, hiddenTopics: [], hiddenProjects: [] }).at(-1)!
    for (const [w, h] of [[1440, 900], [360, 720], [1080, 1080]]) {
      const view = viewport(w, h, w === h ? undefined : Math.min(w, h), mode === 'reveal')
      const { frames, labels } = planCard(card, view)
      const token = labels.find(l => l.text === 'Tokens')
      expect(token).toBeDefined()
      expect(labels.some(l => l.text === '2.1B' && l.delay === token!.delay)).toBe(true)
      for (const [i, f] of frames!.entries()) {
        expect(f.y + f.h).toBeLessThanOrEqual(view.bottom + .01)
        expect(frames!.slice(i + 1).some(g => f.x < g.x + g.w && f.x + f.w > g.x &&
          f.y < g.y + g.h && f.y + f.h > g.y)).toBe(false)
      }
    }
  }
})

test('missing session data keeps the biggest-day scene without inventing a clock', () => {
  const book = structuredClone(yearbook)
  book.stats.longestSession = { minutes: 0, prompts: 1 }
  const card = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const plan = planCard(card, viewport(1080, 1080))
  expect(plan.dial).toBeUndefined()
  expect(plan.copy.headline).toBe('You opened the year with 8 prompts on Jan 1')
  expect(plan.grid.cells.some(c => c.on && c.ink !== 12)).toBe(true)
})

test('history can show the dial and estimated costs without unlocking transcript metrics', () => {
  const book = structuredClone(yearbook)
  book.stats.coverage = book.meta.coverage = {}
  book.stats.longestSession = { minutes: 90, prompts: 2, lowerBound: true, start: '2026-01-01T01:00', activity: [1, 0, 0, 0, 0, 0, 1] }
  book.stats.projects.forEach(p => { p.costEstimated = true })
  const cards = buildStory(book, { mode: 'reveal', hiddenTopics: [], hiddenProjects: [], showCost: true })
  expect(cards.some(c => c.vm.id === 'growth')).toBe(false)
  expect(cards.find(c => c.vm.id === 'showingUp')!.vm.data.activeHours).toBeUndefined()
  const big = cards.find(c => c.vm.id === 'bigOne')!
  expect(big.vm.data.longestSession).toEqual(book.stats.longestSession)
  expect(planCard(big, viewport(1080, 1080)).labels.some(l => l.text.includes('at least'))).toBe(true)
  const { scene, vm } = cards.find(c => c.vm.id === 'fuel')!
  expect(vm.coverageNote).toBe('≈ includes estimates from daily usage')
  expect(scene.copy(vm).details!.join(' ')).toContain(' · ≈ $')
})

test('even a small day without project prompts stays visible alongside estimates', () => {
  const book = structuredClone(yearbook)
  const { cost, projects } = book.stats
  cost.usd = Object.values(cost.byProject).reduce((sum, n) => sum + n, 0) + .001
  projects[0].costEstimated = true
  const { scene, vm } = buildStory(book, { mode: 'reveal', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'fuel')!
  expect(scene.copy(vm).details).toContain('Not linked to a project · <$0.01')
  expect(vm.coverageNote).toBe('≈ includes estimates from daily usage')
})

test('a sparse stretch winds only as far as its capped headline', () => {
  const b = new StatsBuilder(2026, 'UTC')
  for (const hour of [0, 5])
    b.add({ kind: 'prompt', source: 'codex', sessionKey: 's', ts: Date.UTC(2026, 0, 1, hour) })
  const book = { ...yearbook, stats: derive(b.result(), { asOf: '', models: [] }) }
  const card = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const { copy, dial } = planCard(card, viewport(1080, 1080))
  expect(copy.headline).toBe('Your longest session: 30 minutes.')
  expect(dial!.span).toBe(30)
  expect(dial!.knots.map(k => k.count)).toEqual([1, 1])
  expect(dial!.ends[1].text).toBe('00:30')
})

test('a partial seventh lap keeps late stitches at their clock positions', () => {
  const book = structuredClone(yearbook)
  const activity = Array(672).fill(0)
  activity[575] = 2
  activity[671] = 3
  book.stats.longestSession = { minutes: 7 * 1440 + 60, prompts: 5, start: '2026-01-01T00:00', activity }
  const card = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const dial = planCard(card, viewport(1080, 1080)).dial!
  expect(dial.ends[1].text).toBe('01:00')
  expect(dial.knots.map(k => k.count)).toEqual([5])
  expect(dial.knots[0].minute % 1440).toBe(1432.5)
  expect(dial.knots[0].minute).toBeLessThanOrEqual(dial.span)
})

test('multi-day dial separates seven coloured laps with stitches at the right radius', () => {
  const book = structuredClone(yearbook)
  book.stats.longestSession = { minutes: 9 * 1440, prompts: 9, start: '2026-11-10T18:00',
    activity: Array.from({ length: 672 }, (_, i) => Number(i % 96 === 2)) }
  const card = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  for (const [w, h] of [[1080, 1080], [1440, 900], [360, 640], [844, 390]]) {
    const view = viewport(w, h, w === h ? undefined : Math.min(w, h))
    const { dial, labels } = planCard(card, view)
    expect.soft(labels.map(l => l.text)).toContain('+2 days')
    const { laps, knots } = dial!
    expect(laps.map(l => l.ink)).toEqual([10, 11, 0, 1, 2, 3, 4])
    expect(knots.map(k => k.radius)).toEqual(laps.map(l => l.radius))
    for (let i = 1; i < laps.length; i++) {
      const gap = laps[i - 1].radius - laps[i].radius - dial!.width
      expect(gap * view.scale).toBeGreaterThan(1.5)
    }
  }
})

test.each([[300, '23:00'], [360, '00:00']] as const)('cardinal ticks stay clear of both clocks for %i legacy minutes', (minutes, end) => {
  const book = structuredClone(yearbook)
  book.stats.longestSession = { minutes, elapsedMinutes: 360, prompts: 5, start: '2026-01-01T18:00' }
  const card = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const { labels, dial } = planCard(card, viewport(1080, 1080))
  const texts = labels.map(l => l.text)
  expect.soft(texts).toEqual(expect.arrayContaining(['00', '06', '12', '18', '18:00', end]))
  expect.soft(texts).toContain('5 prompts')
  for (const { label } of dial!.ends)
    expect(Math.hypot(label.x - dial!.x, label.y - dial!.y)).toBeGreaterThan(dial!.r * 1.12)
})

test('biggest-day details suppress repeated prompt counts but keep distinct enrichment', () => {
  const book = structuredClone(yearbook)
  book.stats.biggestDay.prompts = 1234
  const plan = (line: string) => {
    book.enrichment!.bigOne = { public: line, reveal: line }
    const card = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
      .find(c => c.scene.id === 'bigOne')!
    return planCard(card, viewport(1080, 1080))
  }
  const same = plan('With {biggestDay.prompts}, you hit a new high')
  expect.soft(same.copy.details!.filter(Boolean)).toHaveLength(1)
  expect.soft(same.labels.filter(l => l.text.includes('1,234'))).toHaveLength(1)
  expect(plan('With {biggestDay}, you hit a new high').copy.details!.filter(Boolean)).toHaveLength(1)
  book.stats.sessions = 1234
  const tied = plan('Across {sessions} sessions')
  expect(tied.copy.details).toContain('Across 1,234 sessions')
  expect(tied.labels.map(l => l.text)).toContain('Across 1,234 sessions')
  const distinct = plan('A burst of inspiration')
  expect(distinct.copy.details).toContain('A burst of inspiration')
  expect(distinct.labels.map(l => l.text)).toContain('A burst of inspiration')
})

test('a saved sparse yearbook winds for the headline and center duration', () => {
  const book = structuredClone(yearbook)
  book.stats.longestSession = { minutes: 30, elapsedMinutes: 300, prompts: 2, start: '2026-01-01T00:00' }
  const saved = parseYearbook(book)
  expect(saved.stats.longestSession.elapsedMinutes).toBe(300)
  const card = buildStory(saved, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const { copy, dial } = planCard(card, viewport(1080, 1080))
  expect(copy.headline).toBe('Your longest session: 30 minutes.')
  expect(dial!.minutes).toBe(30)
  expect.soft(dial!.span).toBe(30)
  expect(dial!.ends[1].text).toBe('00:30')
})

test('a saved 45-minute dial keeps all three prompts from 300 elapsed minutes clear of the clocks', () => {
  const book = structuredClone(yearbook)
  const activity = Array(20).fill(0)
  activity[0] = activity[10] = activity[19] = 1
  book.stats.longestSession = { minutes: 45, elapsedMinutes: 300, prompts: 3, start: '2026-01-01T00:00', activity }
  const card = buildStory(parseYearbook(book), { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  expect(card.vm.data.longestSession).toMatchObject({ activity, elapsedMinutes: 300 })
  const dial = planCard(card, viewport(1080, 1080)).dial!
  expect(dial.ends[1].text).toBe('00:45')
  expect.soft(dial.knots.map(k => k.count)).toEqual([1, 1, 1])
  for (const knot of dial.knots) {
    expect(knot.minute).toBeLessThan(dial.span)
    for (const end of dial.ends) {
      const p = dial.point(end.minute)
      expect.soft(Math.hypot(knot.x - p.x, knot.y - p.y)).toBeGreaterThan(.032 * dial.r)
    }
  }
})

test.each([30, 31])('compressed quarters combine counts and keep the endpoint prompt clear at %i minutes', minutes => {
  const book = structuredClone(yearbook)
  const activity = Array(21).fill(0)
  activity[0] = 2
  activity[1] = 1
  activity[20] = 4
  book.stats.longestSession = { minutes, elapsedMinutes: 300, prompts: 7, start: '2026-01-01T00:00', activity }
  const card = buildStory(parseYearbook(book), { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const dial = planCard(card, viewport(1080, 1080)).dial!
  expect(dial.knots.map(k => k.count)).toEqual([3, 4])
  const end = dial.point(dial.span)
  const last = dial.knots[1]
  expect(Math.hypot(last.x - end.x, last.y - end.y)).toBeGreaterThan(.032 * dial.r)
})

test('a compressed stitch on the last folded quarter clears the end marker', () => {
  const book = structuredClone(yearbook)
  const activity = Array(672).fill(0)
  activity[579] = 1
  book.stats.longestSession = { minutes: 10095, elapsedMinutes: 10155, prompts: 1, start: '2026-01-01T00:00', activity }
  const card = buildStory(parseYearbook(book), { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const dial = planCard(card, viewport(1080, 1080)).dial!
  expect(dial.ends[1].text).toBe('00:15')
  expect(dial.knots.map(k => k.count)).toEqual([1])
  const end = dial.point(dial.span)
  const knot = dial.knots[0]
  expect.soft(Math.hypot(knot.x - end.x, knot.y - end.y)).toBeGreaterThan(.032 * dial.r)
  expect(knot.minute).toBe(5 * 1440 + 7.5)
})

test('a quarter starting at the shortened lap endpoint folds exactly once', () => {
  const book = structuredClone(yearbook)
  const activity = Array(672).fill(0)
  activity[580] = 1
  book.stats.longestSession = { minutes: 7 * 1440 + 60, prompts: 1, start: '2026-01-01T00:00', activity }
  const card = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'bigOne')!
  const dial = planCard(card, viewport(1080, 1080)).dial!
  expect(dial.knots).toMatchObject([{ count: 1, minute: 5 * 1440 + 67.5 }])
})

test('growth labels distinguish zero from one interruption per 2500 sessions', () => {
  const book = structuredClone(yearbook)
  book.stats.growth.interruptsPerSession = { early: 0, late: 1 / 2500 }
  book.stats.growth.sessionMinutes = { early: 1.001, late: 1.002 }
  const card = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'growth')!
  expect(card.scene.copy(card.vm).labels?.filter(l => l.size).map(l => l.text))
    .toEqual(['1.001', '1.002', '0.952', '0.950', '0.000', '<0.001'])
})

test('growth shows the direction of changes below the label precision', () => {
  const book = structuredClone(yearbook)
  book.stats.growth.interruptsPerSession = { early: 0.0004, late: 0.0002 }
  book.stats.growth.sessionMinutes = { early: 2.0001, late: 2.0002 }
  const card = buildStory(book, { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
    .find(c => c.scene.id === 'growth')!
  expect(card.scene.copy(card.vm).labels?.filter(l => l.size).map(l => l.text))
    .toEqual(['2.000', '2.000↑', '0.952', '0.950', '<0.001', '<0.001↓'])
})

test('compressed multi-day stitches clear the start marker in order', () => {
  const book = structuredClone(yearbook)
  const activity = Array(641).fill(0)
  activity[106] = 1
  for (const counts of [[1], [2, 1, 3]]) {
    if (counts.length > 1) activity.splice(105, 3, ...counts)
    book.stats.longestSession = { minutes: 8640, elapsedMinutes: 9600, prompts: counts.length === 1 ? 1 : 6,
      start: '2026-01-01T00:00', activity }
    const card = buildStory(parseYearbook(book), { mode: 'public', hiddenTopics: [], hiddenProjects: [], showCost: true })
      .find(c => c.scene.id === 'bigOne')!
    const dial = planCard(card, viewport(1080, 1080)).dial!
    expect(dial.knots.map(k => k.count)).toEqual(counts)
    let previous = 0
    for (const knot of dial.knots) {
      expect(knot.minute).toBeGreaterThan(previous)
      previous = knot.minute
      for (const end of dial.ends) {
        const p = dial.point(end.minute)
        expect.soft(Math.hypot(knot.x - p.x, knot.y - p.y)).toBeGreaterThan(.032 * dial.r)
      }
    }
  }
})
