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
  await writeFile(path, html.replace('{ /* AI fills this */ }', () => JSON.stringify(year).replaceAll('<', '\\u003c')))
  const url = pathToFileURL(path).href
  await page.goto(url)
  await expect(page.getByText(/2026/).first()).toBeVisible()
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
