import { execFileSync } from 'node:child_process'
import { openStory } from './story.js'
import { build } from 'esbuild'
import { expect, test, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { derive } from '../../src/core/derive.js'
import { claudeCodeEvents } from '../../src/core/sources/claude-code.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'
import type { Yearbook } from '../../src/core/yearbook.js'

declare global {
  interface Window { squareTest: typeof import('../../src/viewer/story.js'); drawn: string[]; widths: Set<string> }
}

// Bundle the square renderer independently for layout checks. Use the
// viewer's already loaded fonts and the exact same embedded yearbook.
async function squares(page: Page, mode: 'public' | 'reveal') {
  const bundle = await build({ entryPoints: ['src/viewer/story.ts'], bundle: true, write: false,
    format: 'iife', globalName: 'squareTest', logLevel: 'silent' })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const results = await page.evaluate(mode => {
    const { buildStory, loadYearbook, renderSquare } = window.squareTest
    return buildStory(loadYearbook(), { mode, showCost: true, hiddenTopics: [], hiddenProjects: [] })
      .map(({ scene, vm }) => {
        const canvas = document.createElement('canvas')
        renderSquare(scene, vm, canvas)
        return [canvas.width, canvas.height]
      })
  }, mode)
  expect(results).toEqual(order.map(() => [1080, 1080]))
}

const order = ['cover', 'showingUp', 'rhythm', 'yourTop', 'eras', 'built', 'topTopics', 'bigOne',
  'rapidFire', 'rapidFire', 'rapidFire', 'rapidFire', 'topModels', 'fuel', 'topMoves', 'growth', 'badges', 'title', 'summary']

async function walk(page: Page, topicsHidden = false) {
  const reveal = await page.locator('#reveal').getAttribute('aria-pressed') === 'true'
  for (const [i, id] of order.filter(id => !topicsHidden || id !== 'topTopics').entries()) {
    if (i) await page.keyboard.press(i % 2 ? 'ArrowRight' : 'Space')
    await expect(page.locator('canvas')).toHaveAttribute('data-scene', reveal && id === 'built' ? 'topProjects' : id)
  }
}

test('plays through all available scenes by keyboard with no console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await openStory(page)
  await walk(page)
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('canvas')).toHaveAttribute('data-scene', 'title')
  expect(errors).toEqual([])
})

test('reduced motion renders settled frames', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStory(page)
  const canvas = page.locator('canvas')
  const frame = () => canvas.evaluate(c => (c as HTMLCanvasElement).toDataURL())
  const before = await frame()
  await page.keyboard.press('p')
  await canvas.hover()
  await page.waitForTimeout(300)
  expect(await frame() === before).toBe(true)
  expect(await page.evaluate(() => [...document.fonts].map(f => f.status))).toEqual(['loaded', 'loaded'])
})

async function recordDrawnText(page: Page) {
  await page.addInitScript(() => {
    const drawn: string[] = []
    Object.assign(window, { drawn })
    const proto = CanvasRenderingContext2D.prototype
    const draw = proto.fillText
    proto.fillText = function (...args) {
      drawn.push(args[0])
      draw.apply(this, args)
    }
  })
}

test('public mode: no planted string is ever drawn', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await recordDrawnText(page)
  const log = () => page.evaluate(() => window.drawn.splice(0).join('\n'))
  await openStory(page, 'planted')
  await walk(page)
  const output = await log()
  await squares(page, 'public')
  const square = await log()
  expect(square).toContain('Your AI felt very appreciated.')
  expect(square).toContain('Top model')
  expect(square).toContain('RAPID FIRE')
  expect(square).not.toContain('OF 04')
  expect(output).toContain('OF 04')
  for (const text of ['make yours · \nyearwoven', 'Your AI felt very appreciated.', 'PROMPTS BY SOURCE', 'Claude Code 60%', 'MESSAGES BY MODEL FAMILY', 'Tool calls',
    '250 active days', 'About 157 hours', 'Full Calendar', '42 sessions', 'Interruptions', '≈ $104 of compute at API list prices', '05:00–08:00'])
    expect(output).toContain(text)
  expect(output).not.toMatch(/lower-bound|as of|Reveal on/i)
  for (const term of ['Zorblax', 'acme-secret-client', 'PLANTED_TOPIC_XYZ', 'jane\u0040corp.com'])
    expect((output + square).includes(term)).toBe(false)
  await page.getByRole('button', { name: 'Reveal' }).click()
  await expect(page.getByText('This view shows project names and specifics. Check before sharing.')).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  for (let i = 1; i < order.length; i++) await page.keyboard.press('ArrowLeft')
  const revealed = await log()
  expect(revealed).toContain('4 projects')
  expect(revealed).not.toContain('Reveal on')
  expect(revealed).toContain('acme-secret-client')
  expect(revealed).toContain('PLANTED_TOPIC_XYZ')
  expect(revealed).toContain('jane\u0040corp.com')
  expect(revealed).toContain('compute at API list prices')
  await squares(page, 'reveal')
  const exported = await log()
  expect(exported).toContain('acme-secret-client')
  expect(exported).toContain('PLANTED_TOPIC_XYZ')
  await page.getByLabel('Show cost').uncheck()
  await page.getByRole('button', { name: 'Hide' }).click()
  await page.getByLabel('acme-secret-client').check()
  await page.getByLabel('PLANTED_TOPIC_XYZ').check()
  await page.keyboard.press('Escape')
  await log()
  await walk(page, true)
  const filtered = await log()
  expect(filtered).toContain('3 projects')
  expect(filtered).not.toMatch(/4 projects|acme-secret-client|PLANTED_TOPIC_XYZ|compute at API list prices/)
})

test('no network requests after load', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  const url = await openStory(page)
  await walk(page)
  expect(requests).toEqual([url])
})

test('the headline width eases from 100 to 75 and playback respects pause and taps', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.clock.install()
  await page.addInitScript(() => {
    const widths = new Set<string>()
    Object.assign(window, { widths })
    const proto = CanvasRenderingContext2D.prototype
    const draw = proto.fillText
    proto.fillText = function (...args) {
      if (this.font.includes('Bricolage')) {
        const [face] = document.fonts
        if ('variationSettings' in face) widths.add(String(face.variationSettings))
      }
      draw.apply(this, args)
    }
  })
  await openStory(page)
  const canvas = page.locator('canvas')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await expect(canvas).toHaveCSS('outline-offset', '-4px')
  await expect(page.locator('#pause')).toHaveCSS('width', '80px')
  await page.clock.fastForward(6000)
  await expect(canvas).toHaveAttribute('data-scene', 'cover')
  await canvas.click({ position: { x: 310, y: 120 } })
  await expect(canvas).toHaveCSS('outline-style', 'none')
  await expect(canvas).toHaveAttribute('data-scene', 'showingUp')
  await canvas.click({ position: { x: 30, y: 120 } })
  await page.keyboard.press('p')
  await page.clock.fastForward(300)
  await page.clock.fastForward(1200)
  const widths = await page.evaluate(() => [...window.widths])
  expect(widths).toContain('"wdth" 100')
  expect(widths).toContain('"wdth" 75')
  expect(widths.length).toBeGreaterThan(2)
  await page.mouse.down()
  await page.clock.fastForward(6000)
  await page.mouse.up()
  await expect(canvas).toHaveAttribute('data-scene', 'cover')
  // Paused navigation skipped the entrance. Resume with only the reading interval.
  await page.clock.fastForward(3900)
  await expect(canvas).toHaveAttribute('data-scene', 'cover')
  await page.clock.fastForward(700)
  await expect(canvas).toHaveAttribute('data-scene', 'showingUp')
})

for (const metric of ['agentRuns', 'agentTool', 'tokens', 'toolCalls'] as const) {
  test('usage-only story shows observed ' + metric, async ({ page }) => {
    const html = await readFile('dist/viewer.html', 'utf8')
    const book: Yearbook = JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
    delete book.enrichment
    const builder = new StatsBuilder(book.meta.year, 'UTC')
    const source = metric === 'agentRuns' || metric === 'agentTool' ? 'codex' : 'claude-code'
    if (source === 'codex') {
      builder.add({ source, sessionKey: 'usage', ts: Date.UTC(book.meta.year, 5, 1),
        kind: metric === 'agentTool' ? 'tool' : 'assistant' })
    } else {
      const date = book.meta.year + '-06-01'
      const cache = metric === 'tokens' ? { dailyModelTokens: [{ date, tokensByModel: { m: 100 } }] }
        : { dailyActivity: [{ date, toolCallCount: 1 }] }
      await writeFile(test.info().outputPath('stats-cache.json'), JSON.stringify(cache))
      for await (const event of claudeCodeEvents(test.info().outputDir, {
        year: book.meta.year, labels: new Map(), includeText: false,
        onCoverage: range => builder.setCoverage(source, range), onWarn: message => { throw new Error(message) },
      })) builder.add(event)
    }
    book.stats = derive(builder.result(), { asOf: '', models: [] })
    book.meta.sources = [source]
    book.meta.coverage = book.stats.coverage
    const path = test.info().outputPath('usage.html')
    await writeFile(path, html.replace('__YEARBOOK__', () => JSON.stringify(book).replaceAll('<', '\\u003c')))
    await page.setViewportSize({ width: 360, height: 740 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await recordDrawnText(page)
    await page.goto(pathToFileURL(path).href)
    await expect(page.locator('main > canvas')).toHaveAttribute('data-scene', 'cover')
    const fact = { agentRuns: '1 agent run', agentTool: '1 agent run', tokens: '100 tokens from cached totals', toolCalls: '1 cached tool call' }[metric]
    const panel = { agentRuns: 'Agent runs', agentTool: 'Agent runs', tokens: 'Tokens', toolCalls: 'Cached tool calls' }[metric]
    const captions = []
    const count = Number((await page.locator('#position').innerText()).split('/')[1])
    for (let i = 0; i < count; i++) {
      if (i) await page.keyboard.press('ArrowRight')
      captions.push(await page.locator('#caption').textContent())
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    }
    await expect(page.locator('main > canvas')).toHaveAttribute('data-scene', 'summary')
    expect.soft(captions.join(' ')).not.toMatch(/0%|Midnight Tinkerer|0 sessions|0 days/)
    expect.soft(captions[0]).toContain(fact)
    expect.soft(captions.at(-1)).toContain(panel + ' · ' + (metric === 'tokens' ? '100' : '1'))
    const text = await page.evaluate(() => window.drawn.join('\n'))
    expect.soft(text).toContain(fact)
    expect(text).toContain(panel)
  })
}

test('missing data and invalid files have readable states', async ({ page }) => {
  const html = await readFile('dist/viewer.html', 'utf8')
  const book: Yearbook = JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
  book.stats.sessions = book.stats.prompts = book.stats.commits.count = 0
  book.stats.agentRuns = book.stats.tokens.total = book.stats.toolCalls = 0
  const path = test.info().outputPath('empty.html')
  await writeFile(path, html.replace('__YEARBOOK__', () => JSON.stringify(book).replaceAll('<', '\\u003c')))
  await page.goto(pathToFileURL(path).href)
  await expect(page.getByRole('status')).toContainText('No activity')
  await page.addInitScript(() => { FontFace.prototype.load = () => Promise.reject(new Error('Font failure')) })
  book.stats.sessions = 1
  const runtime = test.info().outputPath('runtime.html')
  await writeFile(runtime, html.replace('__YEARBOOK__', () => JSON.stringify(book).replaceAll('<', '\\u003c')))
  await page.goto(pathToFileURL(runtime).href)
  await expect(page.getByRole('status')).toContainText('Could not display')
  await page.goto(pathToFileURL('dist/viewer.html').href)
  await expect(page.getByRole('status')).toContainText('Could not open')
})

test('paused pointer ripple changes nearby art but leaves distant pixels alone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openStory(page)
  await page.keyboard.press('ArrowRight')
  const canvas = page.locator('canvas')
  const sample = () => canvas.evaluate(el => {
    const ctx = (el as HTMLCanvasElement).getContext('2d')!
    return [950, 1220].map(x => Array.from(ctx.getImageData(x - 60, 420, 120, 110).data))
  })
  const before = await sample()
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + 950, box.y + 475)
  await expect.poll(async () => (await sample())[0].filter((v, i) => v !== before[0][i]).length,
    { timeout: 2500 }).toBeGreaterThan(100)
  expect((await sample())[1]).toEqual(before[1])
})

test('mobile caption, controls, manual motion preference and Reveal cleanup', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await openStory(page)
  await page.keyboard.press('p')
  await page.clock.fastForward(7000)
  await expect(page.locator('canvas')).toHaveAttribute('data-scene', 'cover')
  await expect(page.locator('#caption')).toContainText('1,084 sessions')
  await expect(page.locator('#caption')).toHaveAttribute('aria-live', 'polite')
  await expect(page.locator('#position')).toBeVisible()
  expect(await page.locator('button:visible').evaluateAll(buttons =>
    buttons.every(b => b.getBoundingClientRect().height >= 44 && b.getBoundingClientRect().width >= 44))).toBe(true)
  await page.locator('#reveal').click()
  await page.getByText('Continue').click()
  await expect(page.getByText('Reveal on · names visible')).toBeVisible()
  await page.locator('#hide').click()
  await page.getByLabel('paper-kite').check()
  await page.keyboard.press('Escape')
  await page.locator('#public').click()
  await expect(page.locator('#choices')).toBeEmpty()
  await page.locator('#reveal').click()
  await page.locator('#hide').click()
  await expect(page.getByLabel('paper-kite')).toBeChecked()
})

test('text has 40px clearance from ink across modes and cost settings', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype
    const paint = proto.fillText
    const fill = proto.fillRect
    const ink: [number, number][] = []
    let reading = false
    proto.fillRect = function (...args) {
      reading = false
      ink.length = 0
      fill.apply(this, args)
    }
    proto.fillText = function (text, x, y, maxWidth) {
      if (text.length > 1) reading = true
      if (this.globalAlpha > .15 && !reading) ink.push([x, y])
      if (reading) {
        const m = this.measureText(text)
        const ratio = maxWidth ? Math.min(1, maxWidth / m.width) : 1
        if (ink.some(([u, v]) => u >= x - m.actualBoundingBoxLeft * ratio - 40 &&
          u <= x + m.actualBoundingBoxRight * ratio + 40 &&
          v >= y - m.actualBoundingBoxAscent - 40 && v <= y + m.actualBoundingBoxDescent + 40))
          document.documentElement.dataset.collision = text
      }
      paint.call(this, text, x, y, maxWidth)
    }
  })
  await openStory(page)
  await walk(page)
  await squares(page, 'public')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.keyboard.press('Home')
  await walk(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.locator('#estimate')).toContainText('Lower-bound estimate · API prices as of 2026-12-12')
  await page.locator('#cost').uncheck()
  await expect(page.locator('#estimate')).toBeHidden()
  for (let i = 1; i < order.length; i++) await page.keyboard.press('ArrowLeft')
  await page.locator('#reveal').click()
  await page.getByText('Continue').click()
  await page.locator('#cost').check()
  await walk(page)
  await squares(page, 'reveal')
  await page.setViewportSize({ width: 390, height: 844 })
  for (let i = 1; i < order.length; i++) await page.keyboard.press('ArrowLeft')
  expect(await page.locator('html').getAttribute('data-collision')).toBeNull()
})

test('full-screen backing store tracks DPR and resizes without changing cards', async ({ browser }) => {
  const page = await browser.newPage({ deviceScaleFactor: 3, reducedMotion: 'reduce' })
  await openStory(page)
  await page.keyboard.press('ArrowRight')
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height })
    const canvas = page.locator('canvas')
    await expect(canvas).toHaveAttribute('width', String(width * 2))
    await expect(canvas).toHaveAttribute('height', String(height * 2))
    expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width, height })
    await expect(canvas).toHaveAttribute('data-scene', 'showingUp')
  }
  await page.setViewportSize({ width: 2560, height: 1440 })
  await expect.poll(() => page.locator('canvas').evaluate(el => {
    const canvas = el as HTMLCanvasElement
    const pixels = canvas.width * canvas.height
    return pixels > 8_380_000 && pixels <= 8_388_608
  })).toBe(true)
  await page.close()
})

test('autoplay gives the cover and each rapid fact their reading time, and controls wake on movement', async ({ page }) => {
  await page.clock.install()
  await openStory(page)
  const canvas = page.locator('canvas')
  await page.keyboard.press('p')
  await page.clock.fastForward(3000)
  await expect(page.locator('main')).not.toHaveClass('idle')
  await page.clock.fastForward(1200)
  await expect(page.locator('main')).toHaveClass('idle')
  await expect(page.locator('#progress')).toHaveCSS('opacity', '1')
  await expect(page.locator('#share')).toHaveCSS('opacity', '0.65')
  await page.mouse.move(150, 150)
  await expect(page.locator('main')).not.toHaveClass('idle')
  await page.clock.fastForward(3800)
  await expect(canvas).toHaveAttribute('data-scene', 'cover')
  await page.clock.fastForward(700)
  await expect(canvas).toHaveAttribute('data-scene', 'showingUp')
  await expect(page.locator('#caption')).toHaveAttribute('aria-live', 'off')
  for (let i = 1; i < order.indexOf('rapidFire'); i++) await page.keyboard.press('ArrowRight')
  await expect(page.locator('#caption')).toHaveAttribute('aria-live', 'polite')
  for (let i = 1; i <= 4; i++) {
    await page.clock.fastForward(5800)
    await expect(page.locator('#caption')).toContainText(new RegExp('0' + i + ' of 04'))
    await page.clock.fastForward(300)
  }
  await expect(canvas).toHaveAttribute('data-scene', 'topModels')
})

test('touch overlay stays visible until first tap and reduced motion keeps it visible', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } })
  await page.clock.install()
  await openStory(page)
  await page.clock.fastForward(3500)
  await expect(page.locator('main')).not.toHaveClass('idle')
  await page.touchscreen.tap(345, 420)
  const next = await page.locator('#next').boundingBox()
  await page.clock.fastForward(4300)
  await expect(page.locator('main')).toHaveClass('idle')
  await page.touchscreen.tap(next!.x + 20, next!.y + 20)
  await expect(page.locator('main')).not.toHaveClass('idle')
  await expect(page.locator('canvas')).toHaveAttribute('data-scene', 'showingUp')
  await expect(page.locator('#pause')).toHaveText('Play')
  await page.touchscreen.tap(next!.x + 20, next!.y + 20)
  await expect(page.locator('canvas')).toHaveAttribute('data-scene', 'rhythm')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.fastForward(3500)
  await expect(page.locator('nav')).toHaveCSS('opacity', '1')
  await page.close()
})

test('summary taps stay put, explicit Replay keeps pause, Home and End jump', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } })
  await openStory(page)
  const canvas = page.locator('canvas')
  await page.keyboard.press('End')
  await expect(canvas).toHaveAttribute('data-scene', 'summary')
  for (const x of [190, 350]) {
    await page.touchscreen.tap(x, 410)
    await expect(canvas).toHaveAttribute('data-scene', 'summary')
  }
  await page.getByText('Replay').tap()
  await expect(canvas).toHaveAttribute('data-scene', 'cover')
  await expect(page.locator('#pause')).toHaveText('Play')
  await page.keyboard.press('End')
  await page.keyboard.press('Home')
  await expect(canvas).toHaveAttribute('data-scene', 'cover')
  await page.close()
})

test('square pixels are identical across viewport sizes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStory(page)
  await squares(page, 'public')
  async function hashes(width: number, height: number) {
    await page.setViewportSize({ width, height })
    return page.evaluate(async () => {
      const { buildStory, loadYearbook, renderSquare } = window.squareTest
      const cards = buildStory(loadYearbook(), { mode: 'public', showCost: true, hiddenTopics: [], hiddenProjects: [] })
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      return Promise.all(cards.map(async ({ scene, vm }) => {
        renderSquare(scene, vm, canvas)
        const pixels = ctx.getImageData(0, 0, 1080, 1080)
        return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', pixels.data)))
      }))
    })
  }
  expect(await hashes(1440, 900)).toEqual(await hashes(390, 844))
})

test('transcript note clears the footer by 24 pixels in every layout', async ({ page }) => {
  await openStory(page)
  await squares(page, 'public')
  const gaps = await page.evaluate(() => {
    const { buildStory, loadYearbook, renderer } = window.squareTest
    const book = loadYearbook()
    if (book.kind !== 'yearwoven.yearbook') throw new Error('Expected a full yearbook')
    book.meta.coverage['claude-code']!.transcriptFrom = '2026-09-01'
    const card = buildStory(book, { mode: 'public', showCost: true, hiddenTopics: [], hiddenProjects: [] }).at(-1)!
    return [[360, 800], [1440, 900], [1080, 1080], [844, 390]].map(([w, h]) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      let note = NaN, footer = NaN
      const paint = ctx.fillText.bind(ctx)
      ctx.fillText = (text, x, y, width) => {
        const metrics = ctx.measureText(text)
        if (text.startsWith('Detailed data:')) note = y + metrics.actualBoundingBoxDescent
        if (text.startsWith('make yours')) footer = y - metrics.actualBoundingBoxAscent
        paint(text, x, y, width)
      }
      renderer(card, w, true, h, w === h ? undefined : Math.min(w, h))(ctx, Infinity, null)
      return (footer - note) * Math.min(w, h) / 1080
    })
  })
  for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(24)
})

test('the session thread counts up, shimmers and settles to the reduced-motion square', async ({ page }) => {
  await openStory(page)
  await squares(page, 'public')
  const result = await page.evaluate(() => {
    const { buildStory, loadYearbook, renderer, renderSquare } = window.squareTest
    const book = loadYearbook()
    if (book.kind !== 'yearwoven.yearbook') throw new Error('Expected a full yearbook')
    book.stats.longestSession = { minutes: 1872, prompts: 8, start: '2026-03-10T23:10',
      activity: [1, 0, 3, ...Array(112).fill(0), 4], project: 'paper-kite' }
    const card = buildStory(book, { mode: 'public', hiddenProjects: [], hiddenTopics: [], showCost: true })
      .find(c => c.scene.id === 'bigOne')!
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1080
    const ctx = canvas.getContext('2d')!
    const words: string[] = []
    const paint = ctx.fillText.bind(ctx)
    ctx.fillText = (...args) => { if (args[0].length > 1) words.push(args[0]); paint(...args) }
    // The thread uses equal time steps. Inspect its actual path separately
    // from the duration counter, which can still animate over a finished dial.
    const lineTo = ctx.lineTo.bind(ctx)
    let segments = 0
    ctx.lineTo = (x, y) => { segments++; lineTo(x, y) }
    const draw = renderer(card, 1080, false)
    const frame = (ms: number) => {
      segments = 0
      words.length = 0
      draw(ctx, ms, null)
      return canvas.toDataURL()
    }
    frame(1250)
    const middle = words.slice(), halfway = segments
    frame(2200)
    const winding = words.slice(), late = segments
    const complete = frame(2500)
    const full = segments
    const shine = frame(2800)
    const final = frame(card.scene.introMs)
    words.length = 0
    renderSquare(card.scene, card.vm, canvas)
    return { middle, winding, words, halfway, late, full, shimmer: shine !== complete && shine !== final, settled: canvas.toDataURL() === final }
  })
  expect(result.halfway / result.full).toBeCloseTo(.75, 2)
  expect(result.late).toBeGreaterThan(result.halfway)
  expect(result.late).toBeLessThan(result.full)
  expect(result.middle).toContain('23h 24m')
  expect.soft(result.winding).not.toContain('31h 12m')
  expect(result.words).toEqual(expect.arrayContaining(['31h 12m', '23:10', '06:22', 'Your longest session']))
  expect(result.words.join(' ')).not.toContain('paper-kite')
  expect(result.shimmer).toBe(true)
  expect(result.settled).toBe(true)
})

test('Reveal fits cost rows, dollar amounts and the attribution note on small screens and exports', async ({ page }) => {
  await openStory(page)
  await squares(page, 'reveal')
  const rows = await page.evaluate(() => {
    const { buildStory, loadYearbook, renderer } = window.squareTest
    const book = loadYearbook()
    if (book.kind !== 'yearwoven.yearbook') throw new Error('Expected a full yearbook')
    book.stats.cost.usd = 26000
    book.stats.projects[0].costEstimated = true
    book.stats.cost.byModel = { 'a-long-model-name-that-may-require-truncation': 21000, middle: 4968, last: 32 }
    const card = buildStory(book, { mode: 'reveal', showCost: true, hiddenTopics: [], hiddenProjects: [] })
      .find(c => c.scene.id === 'fuel')!
    return [[360, 640], [844, 390], [768, 768], [1080, 1080]].map(([w, h]) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      const labels: string[] = []
      ctx.fillText = text => { if (text.length > 1) labels.push(text) }
      renderer(card, w, true, h, w === 1080 ? undefined : Math.min(w, h))(ctx, 0, null)
      return labels.join(' ')
    })
  })
  for (const row of rows) {
    expect(row).toContain('Not linked to a project · $25,896')
    expect(row).toContain('· $21,000')
    expect(row).toContain('last · $32.00')
    expect(row).toContain('≈ includes estimates from daily usage')
    expect(row).toContain('Project costs only cover detailed transcripts (Claude Code keeps 30 days by default)')
  }
})

test('neutral controls meet AA contrast and progress cycles the month palette', async ({ page }) => {
  await openStory(page)
  const result = await page.evaluate(() => {
    const css = (selector: string) => getComputedStyle(document.querySelector(selector)!)
    function luminance(rgb: string) {
      const [r, g, b] = rgb.match(/\d+/g)!.map(n => Number(n) / 255)
        .map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
      return .2126 * r + .7152 * g + .0722 * b
    }
    const contrasts = ['#share', '#public', '#reveal', '#position', '#estimate', '#chip', '#mode', '#selection', '#download'].map(id => {
      const bg = css(id).backgroundColor
      const a = luminance(css(id).color)
      const b = luminance(bg === 'rgba(0, 0, 0, 0)' ? css(id === '#reveal' ? '.switch' : id === '#selection' ? 'dialog' : ':root').backgroundColor : bg)
      return (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
    })
    const progress = Array.from(document.querySelectorAll('#progress i'), el => getComputedStyle(el).backgroundColor)
    const track = luminance(css('#progress span').backgroundColor)
    const thread = getComputedStyle(document.querySelector('#share')!, '::after').backgroundImage
    return { contrasts, progress, thread, trackContrast: progress.map(rgb => (luminance(rgb) + .05) / (track + .05)) }
  })
  expect(Math.min(...result.contrasts)).toBeGreaterThanOrEqual(4.5)
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(13, 12, 11)')
  await expect(page.locator('#share')).toHaveCSS('background-color', 'rgb(243, 238, 228)')
  await page.locator('#share').focus()
  await expect(page.locator('#share')).toHaveCSS('outline', '2px solid rgb(243, 238, 228)')
  expect(Math.min(...result.trackContrast)).toBeGreaterThanOrEqual(3)
  expect(result.thread).toContain('repeating-linear-gradient')
  const colors = new Set(result.thread.match(/rgb\([^)]+\)/g))
  expect([...colors]).toEqual([0, 1, 2, 3, 5, 6, 8, 10].map(i => result.progress[i]))
  expect(new Set(result.progress).size).toBe(12)
  expect(result.progress[12]).toBe(result.progress[0])
})

test('hosted page stays Public through URL, keyboard, cost changes and image export', async ({ page }) => {
  const out = test.info().outputPath('site')
  execFileSync(process.execPath, ['dist/cli.mjs', 'build', '--public', '--yearbook', 'fixtures/yearbook.synthetic.json', '--out', out])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(pathToFileURL(out + '/index.html').href + '?mode=reveal#reveal')
  await expect(page.locator('canvas')).toHaveAttribute('data-scene', 'cover')
  await page.keyboard.press('r')
  await expect(page.locator('#reveal, #hide, #include, #notice, #filters, #chip')).toHaveCount(0)
  await page.evaluate(() => { location.hash = 'mode=reveal' })
  await page.keyboard.press('End')
  await expect(page.locator('#estimate')).toBeVisible()
  await page.getByLabel('Show cost').uncheck()
  await expect(page.locator('#estimate')).toBeHidden()
  await page.keyboard.press('Home')
  for (const id of order.slice(1)) {
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('main > canvas')).toHaveAttribute('data-scene', id)
  }
  await page.getByRole('button', { name: 'Share images' }).click()
  await expect(page.locator('#mode')).toHaveText('Public')
  await expect(page.locator('#include')).toHaveCount(0)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download' }).click()
  expect((await download).suggestedFilename()).toBe('yearwoven-2026-summary.png')
})

test('hosted --no-cost has no switch or dollar amounts on any card', async ({ page }) => {
  const out = test.info().outputPath('site')
  const path = test.info().outputPath('book.json')
  const book: Yearbook = JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
  Object.assign(book.stats.cost, { usd: 987654.321, asOf: '2098-03-17' })
  book.enrichment!.title = { text: 'Spent USD{prompts}', why: { public: 'Spent {sessions}USD', reveal: 'test' } }
  book.enrichment!.topics = [
    { category: 'API spend USD987654.321', label: 'Seashell', match: [], count: 2 },
    { category: 'Rates as of March 17, 2098', label: 'Pebble', match: [], count: 1 },
  ]
  await writeFile(path, JSON.stringify(book))
  execFileSync(process.execPath, ['dist/cli.mjs', 'build', '--public', '--no-cost', '--yearbook', path, '--out', out])
  const html = await readFile(out + '/index.html', 'utf8')
  for (const term of ['USD1,668', '1,084USD', 'USD987654.321', 'March 17, 2098'])
    expect.soft(html.includes(term), term).toBe(false)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await recordDrawnText(page)
  await page.goto(pathToFileURL(out + '/index.html').href)
  await expect(page.locator('main > canvas')).toHaveAttribute('data-scene', 'cover')
  await expect(page.locator('#cost')).toHaveCount(0)
  for (const [i, id] of order.entries()) {
    if (i) await page.keyboard.press('ArrowRight')
    await expect(page.locator('main > canvas')).toHaveAttribute('data-scene', id)
    await expect(page.locator('#estimate')).toBeHidden()
    await expect(page.locator('#caption')).not.toContainText('$')
  }
  const drawn = await page.evaluate(() => window.drawn.join('\n'))
  expect(drawn).toContain('Tokens')
  expect(drawn).not.toMatch(/\$|API list prices|USD|2098/)
  expect(drawn).toContain('Other interests')
})
