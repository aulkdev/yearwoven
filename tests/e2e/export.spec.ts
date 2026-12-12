import { expect, test, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { openStory } from './story.js'

async function share(page: Page) {
  await page.getByRole('button', { name: 'Share images' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('canvas')).toHaveCount(19)
  return dialog
}

async function download(page: Page, name: string) {
  const ready = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download' }).click()
  const file = await ready
  expect(file.suggestedFilename()).toBe(name)
  return readFile(await file.path())
}

async function recordText(page: Page) {
  await page.evaluate(() => {
    window.drawn = []
    const proto = CanvasRenderingContext2D.prototype
    const draw = proto.fillText
    proto.fillText = function (...args) {
      window.drawn.push(args[0])
      draw.apply(this, args)
    }
  })
}

function checkPNG(bytes: Buffer) {
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1080, 1080])
  const chunks = []
  for (let i = 8; i < bytes.length; i += 12 + bytes.readUInt32BE(i))
    chunks.push(bytes.toString('ascii', i + 4, i + 8))
  expect(chunks.join('')).toMatch(/^IHDR(PLTE)?(IDAT)+IEND$/)
}

test('exported PNG is 1080x1080 and identical across two exports', async ({ page }) => {
  await openStory(page)
  await page.keyboard.press('End')
  const dialog = await share(page)
  await expect(dialog.getByText('Public', { exact: true })).toBeVisible()
  await expect(page.locator('main > canvas')).toHaveAttribute('data-scene', 'summary')
  const image = async () => {
    const bytes = await download(page, 'yearwoven-2026-summary.png')
    checkPNG(bytes)
    return createHash('sha256').update(bytes).digest('hex')
  }
  const hash = await image()
  await page.setViewportSize({ width: 360, height: 800 })
  expect(await image()).toBe(hash)
})

test('PNG has no tEXt/iTXt/eXIf chunks', async ({ page }) => {
  await openStory(page)
  await share(page)
  checkPNG(await download(page, 'yearwoven-2026-cover.png'))
})

test('public export of planted fixture: fillText log during export contains no planted strings', async ({ page }) => {
  await openStory(page, 'planted')
  await recordText(page)
  const dialog = await share(page)
  await dialog.getByRole('button', { name: 'Select all' }).click()
  const preview = await page.evaluate(() => window.drawn.splice(0).join('\n'))
  await download(page, 'yearwoven-2026.zip')
  const exported = await page.evaluate(() => window.drawn.join('\n'))
  for (const log of [preview, exported]) {
    expect(log).toContain('RAPID FIRE')
    expect(log).toContain('Your AI felt very appreciated.')
    expect(log).not.toMatch(/zorblax|acme-secret-client|PLANTED_TOPIC_XYZ|jane\u0040corp.com|OF 04|^Public$|^Reveal$/im)
  }
})

async function revealShare(page: Page) {
  const dialog = await share(page)
  await expect(dialog.locator('#mode')).toHaveText('Public')
  const toggle = dialog.getByLabel('Include Reveal details')
  page.once('dialog', async confirmation => {
    expect(confirmation.message()).toContain('These images include project names and specific topics.')
    await confirmation.dismiss()
  })
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  page.once('dialog', confirmation => confirmation.accept())
  await toggle.click()
  await expect(dialog.locator('#mode')).toHaveText('Reveal')
  await expect(dialog.locator('canvas')).toHaveCount(19)
  return dialog
}

test('Reveal requires confirmation and suffixes every PNG', async ({ page }) => {
  await openStory(page)
  await page.locator('#reveal').click()
  await page.getByText('Continue').click()
  const dialog = await revealShare(page)
  checkPNG(await download(page, 'yearwoven-2026-cover-reveal.png'))
  for (const box of await dialog.getByRole('checkbox', { name: /Rapid fire/ }).all()) await box.check()
  const files = unzipSync(await download(page, 'yearwoven-2026.zip'))
  expect(Object.keys(files)).toEqual(['cover', 'rapidFire-1', 'rapidFire-2', 'rapidFire-3', 'rapidFire-4']
    .map(id => 'yearwoven-2026-' + id + '-reveal.png'))
  for (const bytes of Object.values(files)) checkPNG(Buffer.from(bytes))
  expect(new Set(Object.values(files).map(b => createHash('sha256').update(b).digest('hex'))).size).toBe(5)
})

test('mobile picker fits the checkboxes, allows empty selection and saves one numbered fact', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 720 })
  await openStory(page)
  const dialog = await share(page)
  expect(await dialog.getByRole('checkbox').evaluateAll(boxes => boxes.every(box => {
    const row = box.parentElement!
    return row.scrollHeight <= row.clientHeight && row.scrollWidth <= row.clientWidth
  }))).toBe(true)
  await dialog.getByRole('checkbox', { checked: true }).uncheck()
  await expect(dialog.getByRole('button', { name: 'Download' })).toBeDisabled()
  await dialog.getByLabel('Rapid fire 3').check()
  checkPNG(await download(page, 'yearwoven-2026-rapidFire-3.png'))
})

test('closing Reveal discards a pending download even if Public reopens immediately', async ({ page }) => {
  await openStory(page, 'planted')
  await page.locator('#reveal').click()
  await page.getByText('Continue').click()
  const reveal = await revealShare(page)
  await reveal.getByLabel('Your top projects').check()
  await page.evaluate(() => {
    const proto = HTMLCanvasElement.prototype
    const encode = proto.toBlob
    proto.toBlob = function (cb) {
      proto.toBlob = encode
      window.addEventListener('finish-encode', () => encode.call(this, cb, 'image/png'), { once: true })
    }
  })
  const downloads: string[] = []
  page.on('download', file => downloads.push(file.suggestedFilename()))
  await page.getByRole('button', { name: 'Download' }).click()
  await page.keyboard.press('Escape')
  await page.locator('#public').click()
  const dialog = await share(page)
  await recordText(page)
  await page.evaluate(() => window.dispatchEvent(new Event('finish-encode')))
  await dialog.getByLabel('Showing up').check()
  await download(page, 'yearwoven-2026.zip')
  expect(downloads).toEqual(['yearwoven-2026.zip'])
  expect(await page.evaluate(() => window.drawn.join('\n'))).not.toContain('acme-secret-client')
})
