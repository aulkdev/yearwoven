import { expect, test, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import type { Yearbook } from '../../src/core/yearbook.js'

declare global {
  interface Window { drawn: string[]; widths: Set<string> }
}

async function openStory(page: Page, fixture = 'synthetic') {
  const html = await readFile('dist/viewer.html', 'utf8')
  const book: Yearbook = JSON.parse(await readFile(`fixtures/yearbook.${fixture}.json`, 'utf8'))
  // Exercise the web-only topics card alongside CLI projects.
  book.meta.sources.push('chatgpt')
  book.stats.bySource.chatgpt.sessions = 1
  const path = test.info().outputPath('story.html')
  await writeFile(path, html.replace('__YEARBOOK__', () => JSON.stringify(book).replaceAll('<', '\\u003c')))
  const url = pathToFileURL(path).href
  await page.goto(url)
  await expect(page.locator('canvas')).toHaveAttribute('data-scene', 'cover')
  await page.keyboard.press('p')
  return url
}

const order = ['cover', 'showingUp', 'rhythm', 'eras', 'built', 'explored', 'bigOne',
  'rapidFire', 'rapidFire', 'rapidFire', 'rapidFire', 'crew', 'fuel', 'growth', 'badges', 'title', 'summary']

async function walk(page: Page) {
  for (const [i, id] of order.entries()) {
    if (i) await page.keyboard.press(i % 2 ? 'ArrowRight' : 'Space')
    await expect(page.locator('canvas')).toHaveAttribute('data-scene', id)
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

test('public mode: no planted string is ever drawn', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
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
  const log = () => page.evaluate(() => window.drawn.splice(0).join('\n'))
  await openStory(page, 'planted')
  await walk(page)
  const output = await log()
  for (const text of ['make yours · yearwoven', 'Your AI felt very appreciated.', 'Claude 60%', 'Tools/prompt',
    'Most-used move: editing files · 417 times', '≈ $104 of compute at API list prices', '05:00–08:00'])
    expect(output).toContain(text)
  expect(output).not.toMatch(/lower-bound|as of|Reveal on/i)
  for (const term of ['acme-secret-client', 'PLANTED_TOPIC_XYZ', 'jane\u0040corp.com'])
    expect(output.includes(term)).toBe(false)
  await page.getByRole('button', { name: 'Reveal' }).click()
  await expect(page.getByText('This view shows project names and specifics. Check before sharing.')).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  for (let i = 1; i < order.length; i++) await page.keyboard.press('ArrowLeft')
  const revealed = await log()
  expect(revealed).toContain('+1 more')
  expect(revealed).not.toContain('Reveal on')
  expect(revealed).toContain('acme-secret-client')
  expect(revealed).toContain('PLANTED_TOPIC_XYZ')
  expect(revealed).toContain('jane\u0040corp.com')
  expect(revealed).toContain('compute at API list prices')
  await page.getByLabel('Show cost').uncheck()
  await page.getByRole('button', { name: 'Hide' }).click()
  await page.getByLabel('acme-secret-client').check()
  await page.getByLabel('PLANTED_TOPIC_XYZ').check()
  await page.keyboard.press('Escape')
  await log()
  await walk(page)
  expect(await log()).not.toMatch(/acme-secret-client|PLANTED_TOPIC_XYZ|compute at API list prices/)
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
  await page.clock.fastForward(4100)
  await expect(canvas).toHaveAttribute('data-scene', 'showingUp')
})

test('missing data and invalid files have readable states', async ({ page }) => {
  const html = await readFile('dist/viewer.html', 'utf8')
  const book: Yearbook = JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
  book.stats.sessions = book.stats.prompts = book.stats.commits.count = 0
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
  await openStory(page)
  await page.keyboard.press('ArrowRight')
  const canvas = page.locator('canvas')
  const sample = () => canvas.evaluate(el => {
    const ctx = (el as HTMLCanvasElement).getContext('2d')!
    return [220, 830].map(x => Array.from(ctx.getImageData(x - 60, 715, 120, 110).data))
  })
  const before = await sample()
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + box.width * 220 / 1080, box.y + box.height * 770 / 1080)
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
  await expect(page.locator('#caption')).toHaveCSS('font-size', '14px')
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
  await expect(page.locator('#estimate')).toContainText('Lower-bound estimate · API prices as of 2026-12-12')
  await page.locator('#cost').uncheck()
  await expect(page.locator('#estimate')).toBeHidden()
  for (let i = 1; i < order.length; i++) await page.keyboard.press('ArrowLeft')
  await page.locator('#reveal').click()
  await page.getByText('Continue').click()
  await page.locator('#cost').check()
  await walk(page)
  expect(await page.locator('html').getAttribute('data-collision')).toBeNull()
})
