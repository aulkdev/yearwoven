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
    const copy = page.locator(text === year.signoff ? 'article p' : 'h1')
    await expect(copy).toHaveText(text)
    await expect(copy).toBeVisible()
    await expect(page.locator('img')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    if (text !== year.signoff) await page.keyboard.press('ArrowRight')
  }
  await page.clock.fastForward(2700)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save as PNG' }).click()
  const png = await readFile(await (await download).path())
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080])
  expect(requests).toEqual([url])
  await expect(page.locator('main p')).toHaveText(year.signoff)
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('Repeat', { exact: true })).toBeVisible()
})

test('empty mini accepts pasted JSON, supports retry, autoplay and pause', async ({ page }) => {
  await page.clock.install()
  await page.goto(pathToFileURL(file).href)
  const input = page.getByRole('textbox')
  await expect(page.getByRole('alert')).toHaveCSS('margin-block', '0px')
  await input.fill(JSON.stringify({ ...year, signoff: undefined, themes: undefined }))
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('alert')).toHaveText('Missing: signoff, themes')
  await expect(page.getByRole('alert')).toBeVisible()
  await input.fill(JSON.stringify({ ...year, title: {}, eras: [{ label: 'Planting' }], themes: [{}] }))
  await page.getByText('Start').click()
  await expect(page.getByRole('alert')).toHaveText(
    'Missing: title.name, title.why, eras[0].months, eras[0].line, themes[0].label, themes[0].line')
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
  await expect(alert).toHaveText('Invalid JSON. Paste the full story.', { timeout: 1000 })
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
    eras: [...year.eras, { ...year.eras[0], label: 'Local models' }],
    themes: [theme, 'Sketches', 'Local models'].map(label => ({ label, line: 'Keep going.' })) }
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:340px;height:610px"></iframe>')
  await page.locator('iframe').evaluate((iframe, text) => { iframe.setAttribute('srcdoc', text) },
    html.replace('{ /* AI fills this */ }', () => JSON.stringify(story).replaceAll('<', '\\u003c')))
  const frame = page.frameLocator('iframe')
  await expect(frame.locator('main')).toBeVisible()
  for (let i = 0; i < 10; i++) await frame.getByRole('button', { name: 'Next' }).click()
  const label = frame.locator('aside').first().locator('span').filter({ hasText: 'Local models' })
  await expect(label).toHaveCSS('white-space', 'nowrap')
  expect(await label.evaluate(span => span.getClientRects().length)).toBe(1)
  expect(await frame.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(340)
  const save = frame.getByText('Save as PNG')
  type Line = { text: string; width: number; x: number; y: number; squeezed: boolean }
  await save.evaluate(button => {
    const proto = CanvasRenderingContext2D.prototype
    const paint = proto.fillText
    const lines: Line[] = []
    proto.fillText = function (...args) {
      if (this.canvas.isConnected) return paint.apply(this, args)
      lines.push({ text: args[0], width: this.measureText(args[0]).width, x: args[1], y: args[2], squeezed: args[3] !== undefined })
      button.dataset.lines = JSON.stringify(lines)
      paint.apply(this, args)
    }
  })
  await save.press('Enter')
  const lines: Line[] = JSON.parse((await save.getAttribute('data-lines'))!)
  expect.soft(lines.every(l => l.width <= 980 && !l.squeezed)).toBe(true)
  expect.soft(lines.slice(1, 3).map(l => l.text).join(' ')).toBe(title)
  expect.soft(lines.slice(3, 5).map(l => l.text).join(' ')).toBe(signoff)
  const panels = lines.filter(l => l.x !== 540)
  expect(panels.every(l => l.width <= 430 && l.y > 380 && l.y < 750)).toBe(true)
  expect(panels.filter(l => l.x < 540).map(l => l.text)).toEqual(expect.arrayContaining(['Eras', 'New shoots', 'Local models']))
  const themes = panels.filter(l => l.x > 540).map(l => l.text).join('')
  expect(themes).toContain('Themes')
  expect(themes).toContain(theme)
  expect(themes).toContain('Sketches · Local models')
  expect(panels.some(l => l.text.trim().startsWith('·'))).toBe(false)
  expect(new Set(lines.map(l => [l.x, l.y].join())).size).toBe(lines.length)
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
  await pasteStory(page)
}

async function pasteStory(page: Page, story: object = year) {
  await page.goto(pathToFileURL(file).href)
  await page.evaluate(() => {
    const schedule = window.requestAnimationFrame.bind(window)
    let frames = 0
    window.requestAnimationFrame = callback => schedule(time => {
      document.body.dataset.frames = String(++frames)
      callback(time)
    })
  })
  await page.getByRole('textbox').fill(JSON.stringify(story))
  await page.getByText('Start').click()
}

const frames = (page: Page) => page.locator('body').getAttribute('data-frames')
function hash(page: Page) {
  return page.locator('canvas').evaluate(async element => {
    const canvas = element as HTMLCanvasElement
    const bytes = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).join()
  })
}

test('weave resolves once per card, then breathes behind the typed headline and fading detail', async ({ page }) => {
  await openStory(page)
  const start = await hash(page)
  await page.clock.runFor(450)
  const middle = await hash(page)
  expect(middle).not.toBe(start)
  await page.clock.fastForward(2250)
  const settled = await hash(page)
  expect(settled).not.toBe(middle)
  await page.clock.fastForward(7000)
  const outgoing = await hash(page)
  expect(outgoing).not.toBe(settled)
  expect(await page.locator('h1').textContent()).toBe('2026')
  // At time zero the dissolve still shows the entire outgoing field.
  await page.keyboard.press('ArrowRight')
  expect(await hash(page)).toBe(outgoing)
  const detail = page.locator('main p').first()
  await page.clock.runFor(170)
  expect(await page.locator('h1').textContent()).toBe('The G')
  expect(await detail.evaluate(p => getComputedStyle(p).opacity)).toBe('0')
  await page.clock.runFor(320)
  expect(await page.locator('h1').textContent()).toBe(year.title.name)
  const opacity = await detail.evaluate(p => Number(getComputedStyle(p).opacity))
  expect(opacity).toBeGreaterThan(0)
  expect(opacity).toBeLessThan(1)
  await page.clock.fastForward(2300)
  expect(await hash(page)).not.toBe(settled)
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
  await page.clock.fastForward(2700)
  const end = await hash(page)
  const count = await frames(page)
  await page.clock.fastForward(10000)
  expect(await frames(page)).not.toBe(count)
  expect(await hash(page)).not.toBe(end)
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
  const before = await hash(page)
  const count = await frames(page)
  expect(Number(count)).toBeGreaterThan(0)
  await page.clock.fastForward(10000)
  expect(await frames(page)).toBe(count)
  expect(await hash(page)).toBe(before)
  await hide(false)
  await page.clock.fastForward(5800)
  expect(await page.locator('small').textContent()).toBe('My year with AI')
  await page.clock.fastForward(200)
  expect(await page.locator('small').textContent()).toBe('My title')
})

test('reduced motion is immediately complete and stays manual', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStory(page)
  const cover = await hash(page)
  expect(await page.locator('h1').textContent()).toBe('2026')
  await page.getByRole('main').click()
  expect(await page.locator('h1').textContent()).toBe(year.title.name)
  await expect(page.locator('main p').first()).toHaveCSS('opacity', '1')
  await expect(page.getByRole('button', { name: 'Play' })).toBeHidden()
  const title = await hash(page)
  expect(title).not.toBe(cover)
  // A redundant repaint can produce identical pixels. Check for both.
  await page.locator('canvas').evaluate(canvas => {
    const ctx = (canvas as HTMLCanvasElement).getContext('2d')!
    const paint = ctx.fillRect.bind(ctx)
    ctx.fillRect = (...args) => {
      canvas.dataset.repaint = 'yes'
      paint(...args)
    }
  })
  await page.mouse.move(160, 160)
  await page.clock.runFor(250)
  expect(await page.locator('canvas').getAttribute('data-repaint')).toBeNull()
  expect(await hash(page)).toBe(title)
  await page.clock.fastForward(20000)
  await expect(page.locator('nav')).toHaveCSS('opacity', '1')
  expect(await page.locator('h1').textContent()).toBe(year.title.name)
  expect(await frames(page)).toBeNull()
  expect(await hash(page)).toBe(title)
})

test('switching to reduced motion clears an in-flight ripple and stops playback', async ({ page }) => {
  await openStory(page)
  await page.locator('#play').press('Enter')
  await page.clock.fastForward(2600)
  const still = await hash(page)
  await page.mouse.move(260, 155)
  await page.clock.runFor(160)
  expect(await hash(page)).not.toBe(still)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('#play')).toBeHidden()
  expect(await hash(page)).toBe(still)
  const count = await frames(page)
  await page.clock.fastForward(7000)
  expect(await frames(page)).toBe(count)
  await expect(page.locator('h1')).toHaveText('2026')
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
  await page.clock.fastForward(2700)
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
  expect(await frames(page)).not.toBe(count)
  expect(await page.locator('main p').first().textContent()).toBe('Tap to play')
  await play.press('Enter')
  await page.clock.fastForward(3100)
  expect(await page.locator('small').textContent()).toBe('My title')
})

// Sample a CSS-pixel square even when the canvas uses a larger backing store.
function patch(page: Page, x: number, y: number) {
  return page.locator('canvas').evaluate((element, [x, y]) => {
    const canvas = element as HTMLCanvasElement
    const box = canvas.getBoundingClientRect()
    const scale = canvas.width / box.width
    const { data } = canvas.getContext('2d')!.getImageData(
      (x - box.left - 35) * scale, (y - box.top - 35) * scale, 70 * scale, 70 * scale)
    return { pixels: data.join(), light: data.reduce((sum, channel) => sum + channel, 0) }
  }, [x, y])
}

// Replay the same timestamps without input so drift and arrival noise cancel.
for (const state of ['playing', 'paused']) {
  test(`pointer strength stays constant during arrival and hold while ${state}`, async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 540 })
    await openStory(page)
    const sample = async (ms: number, move: boolean) => {
      await pasteStory(page)
      if (state === 'playing') await page.locator('#play').press('Enter')
      await page.clock.fastForward(ms - 160)
      if (move) await page.mouse.move(260, 155)
      await page.clock.fastForward(160)
      const near = await patch(page, 260, 155)
      const edge = await patch(page, 380, 155)
      const far = await patch(page, 650, 155)
      await page.clock.fastForward(1200)
      return { near, edge, far, cooled: await patch(page, 260, 155) }
    }
    const strengths = []
    for (const ms of [300, 4000]) {
      const idle = await sample(ms, false)
      const crest = await sample(ms, true)
      expect(crest.near.light - idle.near.light).toBeGreaterThan(100_000)
      expect(crest.edge.pixels !== idle.edge.pixels).toBe(state === 'paused')
      expect(crest.far.pixels === idle.far.pixels).toBe(true)
      expect(crest.cooled.pixels === idle.cooled.pixels).toBe(true)
      strengths.push(crest.near.light - idle.near.light)
    }
    expect(Math.abs(strengths[1] / strengths[0] - 1), strengths.join(' vs ')).toBeLessThanOrEqual(.15)
  })
}

test('rapid pointer motion leaves a short glowing trail', async ({ page }) => {
  await openStory(page)
  const sample = async (move: boolean) => {
    await page.clock.fastForward(3000)
    if (move) {
      await page.mouse.move(210, 150)
      await page.mouse.move(670, 150, { steps: 24 })
    }
    await page.clock.fastForward(100)
    const trail = await patch(page, 210, 150)
    const tip = await patch(page, 670, 150)
    await page.clock.fastForward(1200)
    return { trail, tip, cooled: await patch(page, 210, 150) }
  }
  const idle = await sample(false)
  await pasteStory(page)
  const sweep = await sample(true)
  expect(sweep.trail.light).toBeGreaterThan(idle.trail.light + 100_000)
  expect(sweep.tip.light).toBeGreaterThan(idle.tip.light)
  expect(sweep.cooled.pixels === idle.cooled.pixels).toBe(true)
})

test('each arrival draws noise glyphs then resolves to the ramp', async ({ page }) => {
  await openStory(page)
  await page.evaluate(() => {
    const proto = CanvasRenderingContext2D.prototype
    const paint = proto.fillText
    proto.fillText = function (...args) {
      const glyph = args[0]
      if (this.canvas.isConnected && !(this.canvas.dataset.glyphs ?? '').includes(glyph))
        this.canvas.dataset.glyphs = (this.canvas.dataset.glyphs ?? '') + glyph
      paint.apply(this, args)
    }
  })
  const glyphs = () => page.locator('canvas').evaluate(canvas => {
    const seen = canvas.dataset.glyphs ?? ''
    canvas.dataset.glyphs = ''
    return seen
  })
  for (let i = 0; i < 2; i++) {
    await page.clock.fastForward(1300)
    const noise = await glyphs()
    for (const glyph of '<>/\\|{}[]~^') expect(noise).toContain(glyph)
    await page.clock.fastForward(1400)
    const settled = await glyphs()
    expect(settled).toMatch(/^[ ·:;+=*#%@]+$/)
    await page.keyboard.press('ArrowRight')
  }
})

test('idle hides the shell after four seconds, movement and keyboard restore it', async ({ page }) => {
  await openStory(page)
  await page.keyboard.press('Space')
  await expect(page.locator('small')).toHaveText('My title', { timeout: 500 })
  const shell = async (opacity: string) => {
    for (const selector of ['header', 'nav'])
      await expect(page.locator(selector)).toHaveCSS('opacity', opacity, { timeout: 1200 })
  }
  await page.clock.fastForward(3900)
  await shell('1')
  await page.clock.fastForward(200)
  await shell('0')
  await page.mouse.move(140, 140)
  await shell('1')
  await page.clock.fastForward(4100)
  await shell('0')
  await page.keyboard.press('ArrowLeft')
  await shell('1')
  await expect(page.locator('small')).toHaveText('My year with AI')
})

test('weave fills the viewport and summary groups all four fields in separate tiles', async ({ page }) => {
  await openStory(page)
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight')
  await page.clock.fastForward(2700)
  for (const viewport of [{ width: 1280, height: 720 }, { width: 360, height: 640 }, { width: 360, height: 360 }]) {
    await page.setViewportSize(viewport)
    await expect(page.locator('canvas')).toHaveCSS('width', viewport.width + 'px')
    await expect(page.locator('canvas')).toHaveCSS('height', viewport.height + 'px')
    const tiles = page.locator('article > :visible')
    await expect(tiles).toHaveCount(4)
    await expect(tiles).toContainText([year.title.name, 'New shoots', literal, year.signoff])
    const boxes = await tiles.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()))
    expect(boxes[1].right).toBeLessThan(boxes[2].left)
    expect(boxes[1].top).toBe(boxes[2].top)
    expect(boxes[0].bottom).toBeLessThan(boxes[1].top)
    expect(boxes[1].bottom).toBeLessThan(boxes[3].top)
    const nav = (await page.locator('nav').boundingBox())!
    expect(boxes[3].bottom).toBeLessThan(nav.y)
    expect(nav.y + nav.height).toBeLessThanOrEqual(viewport.height)
  }
})

test.describe('touch', () => {
  test.use({ hasTouch: true, deviceScaleFactor: 2, viewport: { width: 360, height: 640 } })

  test('tapping faded controls wakes them before activation', async ({ page }) => {
    await openStory(page)
    await page.keyboard.press('ArrowRight')
    await page.clock.fastForward(4100)
    const nav = page.locator('nav')
    await expect(nav).toHaveCSS('opacity', '0')
    await page.locator('#next').tap()
    await expect(nav).toHaveCSS('opacity', '1')
    await expect(page.locator('small')).toHaveText('My title')
    await page.locator('#next').tap()
    await expect(page.locator('small')).toContainText('Era')
  })

  test('a tap on the settled summary ripples and cools', async ({ page }) => {
    await openStory(page)
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight')
    await page.clock.fastForward(2700)
    const near = () => patch(page, 90, 90)
    await page.clock.fastForward(160)
    const idle = await near()
    await page.clock.fastForward(1800)
    const cooled = await near()
    await pasteStory(page)
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight')
    await page.clock.fastForward(2700)
    await page.touchscreen.tap(90, 90)
    await page.clock.fastForward(160)
    expect((await near()).light).toBeGreaterThan(idle.light)
    await page.clock.fastForward(1800)
    expect((await near()).pixels === cooled.pixels).toBe(true)
  })
})

const defaults = { motif: 'weave', palette: 'dawn', energy: 'lively' }

test('each motif has distinct pixels and keeps drifting on hold', async ({ page }) => {
  await page.setViewportSize({ width: 540, height: 540 })
  await openStory(page)
  const hashes = new Set<string>()
  for (const motif of ['weave', 'tide', 'rings', 'rain', 'bloom', 'grid']) {
    await pasteStory(page, { ...year, style: { ...defaults, motif } })
    await page.clock.fastForward(3100)
    const first = await hash(page)
    hashes.add(first)
    await page.clock.fastForward(900)
    expect(await hash(page), motif).not.toBe(first)
  }
  expect(hashes.size).toBe(6)
})

test('card index and text each change the field and revisiting restores it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStory(page)
  const rapid = async (line: string) => {
    await pasteStory(page, { ...year, rapidFire: [line, line] })
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
    return hash(page)
  }
  const first = await rapid('Water')
  await page.keyboard.press('ArrowRight')
  expect(await hash(page)).not.toBe(first)
  await page.keyboard.press('ArrowLeft')
  expect(await hash(page)).toBe(first)
  expect(await rapid('Repeat')).not.toBe(first)
})

test('palettes and energy change the art, malformed styles restore the defaults', async ({ page }) => {
  await page.setViewportSize({ width: 540, height: 540 })
  await openStory(page)
  const render = async (style?: unknown) => {
    await pasteStory(page, { ...year, style })
    await page.clock.fastForward(4000)
    return hash(page)
  }
  const original = await render()
  expect.soft(await render({ palette: 'ocean' })).not.toBe(original)
  expect.soft(await render({ energy: 'calm' })).not.toBe(original)
  const weave = await render(defaults)
  expect(await render({ motif: 'weave' })).toBe(weave)
  const palettes = new Set<string>()
  for (const palette of ['dawn', 'ocean', 'forest', 'neon', 'ember', 'mono']) {
    palettes.add(await render({ ...defaults, palette }))
    const inks = await page.locator('#track i').evaluateAll(nodes => nodes.map(n => getComputedStyle(n).color))
    expect(new Set(inks).size).toBe(8)
  }
  expect(palettes.size).toBe(6)
  expect(await render({ ...defaults, energy: 'calm' })).not.toBe(weave)
  for (const style of [
    null, { motif: 'unknown' }, { ...defaults, motif: 'constructor', palette: 'neon' },
    { ...defaults, motif: 'grid', extra: 'script' }, { ...defaults, palette: ['ocean'] },
    { ...defaults, motif: 'rain', energy: 'fast' },
  ]) expect(await render(style)).toBe(original)
})

test.describe('custom style', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 540, height: 540 } })

  test('valid custom colors replace the palette in pixels, invalid entries drop out', async ({ page }) => {
    const mono = { ...defaults, palette: 'mono' }
    const render = async (colors?: unknown) => {
      await pasteStory(page, { ...year, style: { ...mono, colors } })
      return hash(page)
    }
    const original = await render()
    const colors = ['#FF0000', '#00ff00', '#00FfFf']
    const custom = await render(colors)
    const hues = await page.locator('canvas').evaluate(element => {
      const canvas = element as HTMLCanvasElement
      const { width, height } = canvas
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
      const counts = [0, 0, 0, 0]
      let shifted = 0
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2]
        // Ignore faint antialiased edges. Allow rounding over the near-black canvas.
        if (Math.max(r, g, b) < 70) continue
        // Allow the seeded ±20° shift plus antialiasing and the canvas tint.
        const hue = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180 / Math.PI
        if (hue < -10 && hue > -25) shifted++
        if (Math.abs(hue) < 25) counts[0]++
        else if (Math.abs(hue - 120) < 25) counts[1]++
        else if (Math.abs(hue) > 155) counts[2]++
        else counts[3]++
      }
      return [...counts, shifted]
    })
    expect(hues[4]).toBeGreaterThan(100) // This title shifts red by about -19°.
    expect(hues.slice(0, 3).every(n => n > 100)).toBe(true)
    expect(hues[3]).toBe(0)
    expect(await render([null, 'red', '#fff', ['#abcdef'], '#00000000', ...colors])).toBe(custom)
    expect(await render(['#12345g', ...colors.slice(1)])).toBe(original)
    expect(await render(Array(8).fill('#ff0000'))).not.toBe(original)
    expect(await render(Array(9).fill('#ff0000'))).toBe(original)
  })

  test('dark colors retain their hue and reach relative luminance 0.12', async ({ page }) => {
    await pasteStory(page, { ...year, style: { colors: ['#000000', '#080000', '#0000ff', '#222222', '#0000ff'] } })
    const inks = await page.locator('#track i').evaluateAll(nodes =>
      nodes.slice(0, 3).map(n => getComputedStyle(n).color.match(/\d+/g)!.map(Number)))
    const luminance = (ink: number[]) => {
      const [r, g, b] = ink.map(n => n / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
      return .2126 * r + .7152 * g + .0722 * b
    }
    for (const ink of inks) expect(luminance(ink)).toBeGreaterThanOrEqual(.12)
    const headings = await page.locator('aside b').evaluateAll(nodes =>
      nodes.map(n => getComputedStyle(n).color.match(/\d+/g)!.map(Number)))
    for (const color of headings)
      expect((luminance(color) + .05) / (luminance([22, 21, 20]) + .05)).toBeGreaterThanOrEqual(4.5)
    expect(new Set(inks[0]).size).toBe(1)
    expect(inks[1][0]).toBeGreaterThan(inks[1][1])
    expect(inks[2][2]).toBeGreaterThan(inks[2][0])
  })

  test('focus moves the bright ring and clamps to the canvas', async ({ page }) => {
    await page.setViewportSize({ width: 1080, height: 1080 })
    const rings = { ...defaults, motif: 'rings', colors: Array(3).fill('#ffffff') }
    const render = async (x: number, y: number) => {
      await pasteStory(page, { ...year, style: { ...rings, focus: { x, y } } })
      return hash(page)
    }
    // The first bright ring in the resolved frame has a radius of about 153 pixels.
    for (const [x, y] of [[.25, 1 / 3], [.75, 2 / 3]]) {
      await render(x, y)
      const contrast = await page.locator('canvas').evaluate((element, [x, y]) => {
        const canvas = element as HTMLCanvasElement
        const { data } = canvas.getContext('2d')!.getImageData(x * 1080 - 200, y * 1080 - 200, 400, 400)
        const light = [0, 0], area = [0, 0]
        for (let i = 0; i < data.length / 4; i++) {
          const radius = Math.hypot(i % 400 - 200, Math.floor(i / 400) - 200)
          const band = Math.abs(radius - 153) < 20 ? 0 : Math.abs(radius - 60) < 20 ? 1 : -1
          if (band < 0) continue
          light[band] += data[i * 4] - 13
          area[band]++
        }
        return (light[0] / area[0]) / (light[1] / area[1])
      }, [x, y])
      expect(contrast).toBeGreaterThan(2)
    }
    expect(await render(-2, 4)).toBe(await render(0, 1))
    // With identical inks, repeated text still varies by its seeded position.
    await pasteStory(page, { ...year, rapidFire: ['Seed', 'Seed'], style: { ...rings, focus: { x: .5, y: .5 } } })
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
    const first = await hash(page)
    await page.keyboard.press('ArrowRight')
    expect(await hash(page)).not.toBe(first)
  })

  test('card overrides affect only the requested kinds and inherit other settings', async ({ page }) => {
    const base = { ...defaults, palette: 'ocean', focus: { x: .6, y: .4 } }
    const changed = { motif: 'bloom', energy: 'calm', focus: { x: .2, y: .7 } }
    const frames = (style: object) => deck(page, style)
    const original = await frames(base)
    const all = await frames({ ...base, slides: original.map(() => changed) })
    const motif = await frames({ ...base, slides: original.map(() => ({ motif: 'rings' })) })
    const cards = { cover: changed, theme: { motif: 'rings', extra: 1 }, summary: changed, unknown: changed }
    const mixed = await frames({ ...base, cards })
    expect(mixed).toEqual([all[0], ...original.slice(1, 3), ...motif.slice(3, 6), ...original.slice(6, 9), all[9]])
    expect(mixed[0]).not.toBe(original[0])
    expect(mixed.slice(3, 6)).not.toEqual(original.slice(3, 6))
    const others = await frames({ ...base, cards: { title: changed, era: changed, rapid: changed } })
    expect(others).toEqual([original[0], ...all.slice(1, 3), ...original.slice(3, 6), ...all.slice(6, 9), original[9]])
  })

  test('density changes the number of visible glyphs', async ({ page }) => {
    await page.addInitScript(() => {
      const paint = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (...args) {
        if (this.canvas.isConnected && args[0].trim())
          this.canvas.dataset.count = String(Number(this.canvas.dataset.count ?? 0) + 1)
        paint.apply(this, args)
      }
    })
    const count = async (density?: string) => {
      await pasteStory(page, { ...year, style: { density } })
      return Number(await page.locator('canvas').getAttribute('data-count'))
    }
    const normal = await count('normal')
    expect(await count()).toBe(normal)
    expect(await count('sparse')).toBeLessThan(normal)
    expect(await count('dense')).toBeGreaterThan(normal)
  })

  test('garbage values never throw or override valid settings', async ({ page }) => {
    const errors: Error[] = []
    page.on('pageerror', error => errors.push(error))
    const base = { ...defaults, motif: 'tide', palette: 'forest' }
    await pasteStory(page, { ...year, style: base })
    const expected = await hash(page)
    for (const bad of [null, 1, 'constructor', ['rings'], { toString: null }, { x: '1', y: .2 }]) {
      const cover = { motif: bad, energy: bad, focus: bad }
      const style = { ...base, focus: bad, colors: [bad, bad, bad], density: bad, cards: { cover } }
      await pasteStory(page, { ...year, style })
      expect(await hash(page)).toBe(expected)
    }
    await pasteStory(page)
    const fallback = await hash(page)
    for (const style of [42, ['bloom'], { toString: null }, { colors: {}, cards: 42, density: ['dense'] }]) {
      await pasteStory(page, { ...year, style })
      expect(await hash(page)).toBe(fallback)
    }
    expect(errors).toEqual([])
  })
})

async function deck(page: Page, style?: object, name = year.title.name) {
  await pasteStory(page, { ...year, title: { ...year.title, name }, style })
  const frames = [await hash(page)]
  while (await page.locator('#next').isEnabled()) {
    await page.keyboard.press('ArrowRight')
    frames.push(await hash(page))
  }
  return frames
}

test.describe('slide rotation', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 540, height: 540 } })

  test('default motifs cycle through all six in title-seeded order', async ({ page }) => {
    const motifs = ['weave', 'tide', 'rings', 'rain', 'bloom', 'grid']
    // Identify each rendered motif by comparing with explicitly styled frames.
    const identify = async (name: string, style?: object) => {
      const auto = await deck(page, style, name)
      const matches = auto.map(() => [] as string[])
      for (const motif of motifs) {
        const forced = await deck(page, { ...style, slides: auto.map(() => ({ motif })) }, name)
        forced.forEach((frame, i) => { if (frame === auto[i]) matches[i].push(motif) })
      }
      expect(matches.every(m => m.length === 1)).toBe(true)
      return matches.flat()
    }
    const original = await identify(year.title.name)
    expect(new Set(original.slice(0, 6)).size).toBe(6)
    expect(original.slice(6)).toEqual(original.slice(0, 4))
    expect(await identify('The Painter')).not.toEqual(original)
    const styled = await identify(year.title.name, { ...defaults, motif: 'rain' })
    expect(styled[0]).toBe('rain')
    expect(styled.at(-1)).toBe('rain')
    expect(new Set(styled.slice(0, 6)).size).toBe(6)
  })

  test('adjacent slides move the bright centroid and shift dominant hue', async ({ page }) => {
    await pasteStory(page)
    let previous
    for (let slide = 0; slide < 10; slide++) {
      const frame = await page.locator('canvas').evaluate(element => {
        const canvas = element as HTMLCanvasElement
        const { width, height } = canvas
        const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
        let x = 0, y = 0, count = 0
        const bins = Array<number>(36).fill(0)
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2]
          if (Math.max(r, g, b) < 70) continue
          const hue = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b)
          bins[(Math.round(hue * 18 / Math.PI) + 36) % 36]++
          count++
          x += i / 4 % width
          y += Math.floor(i / 4 / width)
        }
        return { x: x / count / width, y: y / count / height, hue: bins.indexOf(Math.max(...bins)) }
      })
      if (previous) {
        const delta = Math.abs(frame.hue - previous.hue)
        expect.soft(Math.min(delta, 36 - delta), 'hue at ' + slide).toBeGreaterThan(1)
        expect.soft(Math.hypot(frame.x - previous.x, frame.y - previous.y), 'focus at ' + slide).toBeGreaterThan(.1)
      }
      previous = frame
      await page.keyboard.press('ArrowRight')
    }
  })

  test('focus is cover-only and rapid fire defaults to sparse, lively glyphs', async ({ page }) => {
    const auto = await deck(page)
    const focused = await deck(page, { focus: { x: .1, y: .9 } })
    expect(focused[0]).not.toBe(auto[0])
    expect(focused.slice(1)).toEqual(auto.slice(1))
    const explicit = await deck(page, { density: 'sparse', energy: 'lively' })
    expect(explicit.slice(6, 9)).toEqual(auto.slice(6, 9))
    expect(explicit[1]).not.toBe(auto[1])
  })

  test('slide 3 wins over kind, inherits other fields and leaves siblings alone', async ({ page }) => {
    const theme = { motif: 'grid', focus: { x: 0, y: .2 }, energy: 'calm' }
    const base = { cards: { theme } }
    const before = await deck(page, base)
    const atThree = (entry: unknown) => deck(page, { ...base, slides: [null, {}, false, entry] })
    const changed = { motif: 'rings', focus: { x: 1, y: .8 }, energy: 'lively' }
    const reference = await deck(page, { cards: { theme: changed } })
    const mixed = await atThree(changed)
    expect(mixed[3]).not.toBe(before[3])
    expect(mixed).toEqual(before.map((frame, i) => i === 3 ? reference[i] : frame))
    for (const entry of [{ motif: 'rings' }, { energy: 'lively' }, { focus: changed.focus },
      { colors: Array(3).fill('#00ff00') }, { density: 'sparse' }]) {
      const single = await atThree(entry)
      expect(single[3]).not.toBe(before[3])
      expect(single.slice(4)).toEqual(before.slice(4))
      const inherited = await atThree({ ...theme, ...entry })
      expect(single).toEqual(inherited)
    }
    expect(await atThree({ motif: 'constructor', colors: ['red'], focus: { x: '0', y: 1 },
      density: ['dense'], energy: 1 })).toEqual(before)
    expect(await deck(page, { ...base, slides: { 3: changed } })).toEqual(before)
  })
})

test('dissolve mixes outgoing red glyphs with green arrival before clearing red', async ({ page }) => {
  await openStory(page)
  await pasteStory(page, { ...year, style: { slides: ['#ff0000', '#00ff00'].map(c => ({ colors: [c, c, c] })) } })
  const sample = () => page.locator('canvas').evaluate(element => {
    const canvas = element as HTMLCanvasElement
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    let red = 0, green = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 45 && data[i] > 2 * data[i + 1]) red++
      if (data[i + 1] > 45 && data[i + 1] > 2 * data[i]) green++
    }
    return { red, green }
  })
  await page.clock.fastForward(3000)
  const start = await sample()
  expect(start.green).toBe(0)
  await page.keyboard.press('ArrowRight')
  await page.clock.fastForward(1000)
  const middle = await sample()
  expect(middle.red).toBeGreaterThan(500)
  expect(middle.red).toBeLessThan(start.red)
  expect(middle.green).toBeGreaterThan(500)
  await page.clock.fastForward(1700)
  expect((await sample()).red).toBe(0)
})
