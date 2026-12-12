import { expect, test } from '@playwright/test'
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
  await page.goto(url)
  await expect(page.getByText(/2026/).first()).toBeVisible({ timeout: 1000 })
  await page.getByRole('main').click()
  for (const text of [year.title.name, 'New shoots', literal, 'Curiosity', 'Patience', ...year.rapidFire, year.signoff]) {
    await expect(page.getByText(text, { exact: true })).toBeVisible()
    await expect(page.locator('img')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    if (text !== year.signoff) await page.keyboard.press('ArrowRight')
  }
  const weave = () => page.locator('canvas').evaluate(canvas => (canvas as HTMLCanvasElement).toDataURL())
  const background = await weave()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save as PNG' }).click()
  const png = await readFile(await (await download).path())
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080])
  expect(requests).toEqual([url])
  expect(await weave() === background).toBe(true)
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
