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
  expect(output).toContain('make yours · yearwoven')
  for (const term of ['acme-secret-client', 'PLANTED_TOPIC_XYZ', 'jane\u0040corp.com'])
    expect(output.includes(term)).toBe(false)
  await page.getByRole('button', { name: 'Reveal' }).click()
  await expect(page.getByText('This view shows project names and specifics. Check before sharing.')).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  for (let i = 1; i < order.length; i++) await page.keyboard.press('ArrowLeft')
  const revealed = await log()
  expect(revealed).toContain('acme-secret-client')
  expect(revealed).toContain('PLANTED_TOPIC_XYZ')
  expect(revealed).toContain('jane\u0040corp.com')
  expect(revealed).toContain('API compute')
  await page.getByLabel('Show cost').uncheck()
  await page.getByRole('button', { name: 'Hide' }).click()
  await page.getByLabel('acme-secret-client').check()
  await page.getByLabel('PLANTED_TOPIC_XYZ').check()
  await page.keyboard.press('Escape')
  await log()
  await walk(page)
  expect(await log()).not.toMatch(/acme-secret-client|PLANTED_TOPIC_XYZ|API compute/)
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
  await page.clock.fastForward(6000)
  await expect(canvas).toHaveAttribute('data-scene', 'cover')
  await canvas.click({ position: { x: 310, y: 120 } })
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
  await page.goto(pathToFileURL('dist/viewer.html').href)
  await expect(page.getByRole('status')).toContainText('Could not open')
})
