import { expect, test, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const file = 'mini/mini.html'
const literal = '<img src=x onerror=alert(1)>'
const year = {
  year: 2026, title: { name: 'The Gardener', why: 'You made room to grow.' },
  eras: [{ label: 'New shoots', months: 'March to May', line: 'You planted an idea.' }],
  themes: [literal, 'Curiosity', 'Patience'].map(label => ({ label, line: 'You kept asking why.' })),
  rapidFire: ['Seed', 'Water', 'Repeat'], signoff: 'Keep growing.',
}

test('standalone mini plays every card with literal text and saves a square PNG', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => requests.push(request.url()))
  await page.setViewportSize({ width: 360, height: 640 })
  const html = await readFile(file, 'utf8')
  const path = test.info().outputPath('story.html')
  await writeFile(path, html.replaceAll('{ /* AI fills this */ }', () => JSON.stringify(year).replaceAll('<', '\\u003c')))
  const url = pathToFileURL(path).href
  await page.clock.install()
  await page.goto(url)
  await expect(page.getByText(/2026/).first()).toBeVisible({ timeout: 1000 })
  await page.getByRole('main').click()
  for (const text of [year.title.name, 'New shoots', literal, 'Curiosity', 'Patience', ...year.rapidFire, year.signoff]) {
    await expect(page.getByText(text, { exact: true })).toBeVisible()
    await expect(page.locator('img')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    if (text !== year.signoff) await page.keyboard.press('ArrowRight')
  }
  await page.clock.fastForward(1200)
  const background = await pixels(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save as PNG' }).click()
  const png = await readFile(await (await download).path())
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080])
  expect(requests).toEqual([url])
  expect(await pixels(page) === background).toBe(true)
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('Repeat', { exact: true })).toBeVisible()
})

test('empty mini accepts pasted JSON, supports retry, autoplay and pause', async ({ page }) => {
  await page.clock.install()
  await page.goto(pathToFileURL(file).href)
  const input = page.getByRole('textbox')
  await input.fill('{}')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await input.fill(JSON.stringify(year))
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(input).toBeHidden()
  await page.getByRole('button', { name: 'Play' }).click()
  await page.clock.fastForward(7000)
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.clock.fastForward(7000)
  await expect(page.getByText(year.title.name)).toBeVisible()
})

test('bad embedded YEAR explains how to recover above the paste box', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const html = await readFile(file, 'utf8')
  await page.setContent(html.replace('{ /* AI fills this */ }', '{"year": 2026,}'))
  const alert = page.getByRole('alert')
  await expect(alert).toContainText(/invalid JSON.*paste/i, { timeout: 1000 })
  expect((await alert.boundingBox())!.height).toBeLessThan(30)
  expect((await alert.boundingBox())!.y).toBeLessThan((await page.getByRole('textbox').boundingBox())!.y)
  await page.getByRole('textbox').fill(JSON.stringify(year))
  await page.getByText('Start').click()
  await expect(page.getByRole('main')).toBeVisible()
})

test('coerces non-string fields and shows a month range', async ({ page }) => {
  await page.goto(pathToFileURL(file).href)
  await page.getByRole('textbox').fill(JSON.stringify({ ...year, title: { name: 123, why: true },
    eras: [{ label: 4, months: ['April', 'June'], line: false }], rapidFire: [5], signoff: 6 }))
  await page.getByText('Start').click()
  await expect(page.getByRole('main')).toBeVisible({ timeout: 1000 })
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('h1')).toHaveText('123')
  await expect(page.locator('main p').first()).toHaveText('true')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('small')).toHaveText('Era · April – June')
})

test('sandboxed summary offers a saveable image with wrapped, measured text', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const title = 'The Curious Inventor of Wonderfully Elaborate Garden Gadgets'
  const signoff = 'Keep growing your ideas and finding ways to make the days a little brighter.'
  const html = await readFile(file, 'utf8')
  const theme = 'W'.repeat(60)
  const story = { ...year, title: { ...year.title, name: title }, signoff,
    themes: year.themes.map((t, i) => i ? t : { ...t, label: theme }) }
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:340px;height:610px"></iframe>')
  await page.locator('iframe').evaluate((iframe, text) => { iframe.setAttribute('srcdoc', text) },
    html.replace('{ /* AI fills this */ }', () => JSON.stringify(story).replaceAll('<', '\\u003c')))
  const frame = page.frameLocator('iframe')
  await expect(frame.locator('main')).toBeVisible()
  for (let i = 0; i < 9; i++) await frame.getByRole('button', { name: 'Next' }).click()
  const save = frame.getByText('Save as PNG')
  await save.evaluate(button => {
    const proto = CanvasRenderingContext2D.prototype
    const paint = proto.fillText
    const lines: { text: string; width: number; y: number; squeezed: boolean }[] = []
    proto.fillText = function (...args) {
      if (this.canvas.isConnected) return paint.apply(this, args)
      lines.push({ text: args[0], width: this.measureText(args[0]).width, y: args[2], squeezed: args[3] !== undefined })
      button.dataset.lines = JSON.stringify(lines)
      paint.apply(this, args)
    }
  })
  await save.press('Enter')
  const lines: { text: string; width: number; y: number; squeezed: boolean }[] = JSON.parse((await save.getAttribute('data-lines'))!)
  expect.soft(lines.every(l => l.width <= 980 && !l.squeezed)).toBe(true)
  expect.soft(lines.slice(1, 3).map(l => l.text).join(' ')).toBe(title)
  expect.soft(lines.slice(3, 5).map(l => l.text).join(' ')).toBe(signoff)
  expect.soft(lines.filter(l => l.text.includes('WWW'))).toHaveLength(2)
  expect(new Set(lines.map(l => l.y)).size).toBe(lines.length)
  const dialog = frame.getByRole('dialog')
  await expect(dialog).toContainText('Right-click or long-press to save', { timeout: 1000 })
  const image = dialog.locator('img')
  await expect(image).toHaveJSProperty('naturalWidth', 1080)
  expect((await image.boundingBox())!.width).toBeLessThan(340)
  await dialog.getByRole('button', { name: 'Close' }).press('Enter')
  await expect(dialog).toBeHidden()
})

async function openStory(page: Page) {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  await page.goto(pathToFileURL(file).href)
  await page.evaluate(() => {
    const schedule = window.requestAnimationFrame.bind(window)
    let frames = 0
    window.requestAnimationFrame = callback => schedule(time => {
      document.body.dataset.frames = String(++frames)
      callback(time)
    })
  })
  await page.getByRole('textbox').fill(JSON.stringify(year))
  await page.getByText('Start').click()
}

const frames = (page: Page) => page.locator('body').getAttribute('data-frames')
const pixels = (page: Page) => page.locator('canvas').evaluate(canvas => (canvas as HTMLCanvasElement).toDataURL())

test('weave resolves once per card, then breathes behind the typed headline and fading detail', async ({ page }) => {
  await openStory(page)
  const start = await pixels(page)
  await page.clock.runFor(450)
  const middle = await pixels(page)
  expect(middle !== start).toBe(true)
  await page.clock.runFor(480)
  const settled = await pixels(page)
  expect(settled !== middle).toBe(true)
  const style = () => page.locator('canvas').getAttribute('style')
  const still = await style()
  await page.clock.fastForward(7000)
  expect(await pixels(page) === settled).toBe(true)
  expect(await style()).not.toBe(still)
  expect(await page.locator('h1').textContent()).toBe('2026')
  await page.getByRole('main').click()
  expect(await pixels(page) === start).toBe(true)
  const detail = page.locator('main p').first()
  await page.clock.runFor(170)
  expect(await page.locator('h1').textContent()).toBe('The G')
  expect(await detail.evaluate(p => getComputedStyle(p).opacity)).toBe('0')
  await page.clock.runFor(320)
  expect(await page.locator('h1').textContent()).toBe(year.title.name)
  const opacity = await detail.evaluate(p => Number(getComputedStyle(p).opacity))
  expect(opacity).toBeGreaterThan(0)
  expect(opacity).toBeLessThan(1)
  await page.clock.runFor(450)
  expect(await pixels(page) === settled).toBe(true)
  await expect(detail).toHaveCSS('opacity', '1')
})

test('cover tap starts playback, navigation resets holds and rapid fire stops on the summary', async ({ page }) => {
  await openStory(page)
  await page.getByRole('main').click()
  const bars = page.locator('#track i')
  const colors = await bars.evaluateAll(nodes => nodes.map(n => getComputedStyle(n).color))
  expect(colors).toHaveLength(10)
  expect(new Set(colors).size).toBe(8)
  const label = page.locator('small')
  await page.clock.fastForward(5900)
  expect(await label.textContent()).toBe('My title')
  const filled = (i: number) => bars.nth(i).evaluate(b => parseFloat(getComputedStyle(b).backgroundSize))
  expect(await filled(0)).toBe(100)
  expect(await filled(1)).toBeGreaterThan(97)
  expect(await filled(2)).toBe(0)
  await page.clock.fastForward(200)
  expect(await label.textContent()).toContain('Era')
  await page.clock.fastForward(4000)
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
  await page.clock.fastForward(4400)
  expect(await page.locator('h1').textContent()).toBe('Seed')
  await page.clock.fastForward(200)
  await page.clock.runFor(300)
  expect(await page.locator('h1').textContent()).toBe('Water')
  await page.clock.fastForward(4400)
  await page.clock.fastForward(4600)
  expect(await label.textContent()).toContain('2026')
  await page.clock.runFor(1000)
  const end = await pixels(page)
  const count = await frames(page)
  await page.clock.fastForward(10000)
  expect(await frames(page)).toBe(count)
  expect(await pixels(page) === end).toBe(true)
  await expect(page.getByText('Replay')).toBeVisible()
})

test('hidden time does not consume the hold or run animation frames', async ({ page }) => {
  await openStory(page)
  await page.getByRole('button', { name: 'Play' }).click()
  await page.clock.runFor(64)
  const hide = (hidden: boolean) => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { value, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  await hide(true)
  const before = await pixels(page)
  const count = await frames(page)
  expect(Number(count)).toBeGreaterThan(0)
  await page.clock.fastForward(10000)
  expect(await frames(page)).toBe(count)
  expect(await pixels(page) === before).toBe(true)
  await hide(false)
  await page.clock.fastForward(5800)
  expect(await page.locator('small').textContent()).toBe('My year with AI')
  await page.clock.fastForward(200)
  expect(await page.locator('small').textContent()).toBe('My title')
})

test('reduced motion is immediately complete and stays manual', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStory(page)
  const cover = await pixels(page)
  expect(await page.locator('h1').textContent()).toBe('2026')
  await page.getByRole('main').click()
  expect(await page.locator('h1').textContent()).toBe(year.title.name)
  await expect(page.locator('main p').first()).toHaveCSS('opacity', '1')
  await expect(page.getByRole('button', { name: 'Play' })).toBeHidden()
  await page.clock.fastForward(20000)
  expect(await page.locator('h1').textContent()).toBe(year.title.name)
  expect(await frames(page)).toBeNull()
  expect(await pixels(page) === cover).toBe(true)
})

test('saving during assembly produces the same PNG as the finished summary', async ({ page }) => {
  await openStory(page)
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight')
  const save = async () => {
    const download = page.waitForEvent('download')
    await page.getByText('Save as PNG').click()
    return readFile(await (await download).path())
  }
  expect(await page.locator('h1').textContent()).toBe('')
  const early = await save()
  await page.clock.runFor(1000)
  expect(await page.locator('h1').textContent()).toBe(year.title.name)
  expect(early.equals(await save())).toBe(true)
})

test('Play updates the cover hint and resumes the remaining hold after a pause', async ({ page }) => {
  await openStory(page)
  const play = page.locator('#play')
  await play.press('Enter')
  await page.clock.fastForward(3000)
  expect(await page.locator('main p').first().textContent()).toBe('Tap to turn the page')
  await play.press('Space')
  const count = await frames(page)
  await page.clock.fastForward(10000)
  expect(await frames(page)).toBe(count)
  expect(await page.locator('main p').first().textContent()).toBe('Tap to play')
  await play.press('Enter')
  await page.clock.fastForward(3100)
  expect(await page.locator('small').textContent()).toBe('My title')
})
