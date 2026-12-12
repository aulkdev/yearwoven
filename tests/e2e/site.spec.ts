import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { strToU8, zipSync } from 'fflate'
import { preview, type PreviewServer } from 'vite'
import { StatsBuilder } from '../../src/core/stats-builder.js'

let server: PreviewServer
let url: string
test.beforeAll(async () => {
  server = await preview({ configFile: false, build: { outDir: 'dist-site' }, base: '/yearwoven/',
    preview: { host: '127.0.0.1', port: 0 } })
  url = server.resolvedUrls!.local[0]
})
test.afterAll(async () => { await server?.close() })

const year = new Date().getFullYear()
function archive(rows: unknown[], name = 'export.zip') {
  return { name, mimeType: 'application/zip',
    buffer: Buffer.from(zipSync({ 'conversations.json': strToU8(JSON.stringify(rows)) })) }
}
function claude(count = 1, y = year) {
  return archive(Array.from({ length: count }, (_, i) => ({
    uuid: 'session' + i, chat_messages: [{ uuid: 'a', sender: 'human',
      created_at: y + '-04-15T12:00:00Z', text: 'Help me bake a sourdough loaf ' + i }],
  })))
}
async function story(page: Page, count = 1) {
  await page.goto(url)
  await page.locator('[type=file]').setInputFiles(claude(count))
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'cover')
  await page.getByRole('button', { name: 'Make it personal' }).click()
  await expect(page.locator('#digest')).toHaveValue(/sourdough/)
}
async function apply(page: Page) {
  const answer = { schemaVersion: 1, topics: [{ label: 'Bread', category: 'Cooking', match: ['sourdough'], count: 99 }],
    eras: [{ from: year + '-01-01', to: year + '-12-31', label: { public: 'Making things', reveal: 'Baking' } }],
    rapidFire: [] }
  await page.locator('#answer').fill('```json\n' + JSON.stringify(answer) + '\n```')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.locator('#personal')).not.toBeVisible()
}

test('drop synthetic claude.ai zip → story plays, no network requests beyond page assets', async ({ page, context }) => {
  const requests: string[] = []
  const errors: string[] = []
  context.on('request', r => requests.push(r.url()))
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(url)
  const dataTransfer = await page.evaluateHandle(bytes => {
    const data = new DataTransfer()
    data.items.add(new File([new Uint8Array(bytes)], 'export.zip'))
    return data
  }, [...claude().buffer])
  await page.locator('#dropzone').dispatchEvent('drop', { dataTransfer })
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'cover')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'showingUp')
  expect(requests.filter(r => r !== url && !r.startsWith(url + 'assets/'))).toEqual([])
  expect(errors).toEqual([])
})

test('copy digest ≤ 30 KB; edited digest is what gets copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
  await story(page, 600)
  const original = await page.locator('#digest').inputValue()
  expect(Buffer.byteLength(original)).toBeLessThanOrEqual(30_000)
  const edited = '{"samples":["edited"]}'
  await page.locator('#digest').fill(edited)
  await page.getByText('Copy prompt + digest').click()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain(await readFile('ENRICHMENT.md', 'utf8'))
  expect(copied.endsWith(edited)).toBe(true)
  expect(copied).not.toContain('Help me bake')
  const download = page.waitForEvent('download')
  await page.getByText('Download .txt').click()
  expect(await readFile(await (await download).path(), 'utf8')).toBe(copied)
})

test('paste fenced enrichment → eras scene appears', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await story(page)
  await page.locator('#answer').fill('bad answer')
  await page.getByText('Apply', { exact: true }).click()
  await expect(page.locator('#personal [role=alert]')).toContainText('JSON')
  await page.locator('#digest').fill('{"samples":[]}')
  await apply(page)
  await expect(page.locator('#changes')).toContainText('counted')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'showingUp')
  for (let i = 0; i < 4 && await page.locator('main canvas').getAttribute('data-scene') !== 'eras'; i++)
    await page.keyboard.press('ArrowRight')
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'eras')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#caption')).toContainText('Cooking · 1 session')
})

test('CSP blocks fetch to external origin', async ({ page }) => {
  await page.goto(url)
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; connect-src 'none'; worker-src 'self' blob:")
  expect(await page.evaluate(async () => {
    const blocked = new Promise<string>(resolve =>
      document.addEventListener('securitypolicyviolation', e => resolve(e.effectiveDirective), { once: true }))
    try { await fetch('https://example.com') } catch { return blocked }
    return 'allowed'
  })).toBe('connect-src')
})

test('no localStorage or IndexedDB writes through apply and start over', async ({ page }) => {
  const writes: string[] = []
  await page.exposeFunction('recordWrite', (name: string) => writes.push(name))
  await page.addInitScript(() => {
    for (const [object, key] of [[Storage.prototype, 'setItem'], [IDBFactory.prototype, 'open']] as const) {
      Object.defineProperty(object, key, { value: () => Reflect.get(window, 'recordWrite')(key) })
    }
  })
  await story(page)
  await apply(page)
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  await page.getByText('Start over').click()
  await expect(page.locator('#dropzone')).toBeVisible()
  await expect(page.locator('#answer')).toHaveValue('')
  await expect(page.locator('#digest')).toHaveValue('')
  expect(await page.evaluate(() => indexedDB.databases())).toEqual([])
  expect(writes).toEqual([])
})

test('mobile viewport landing renders without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto(url)
  await expect(page.getByText('Everything runs in your browser. Nothing is uploaded.')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('merges Claude, ChatGPT and CLI stats, counting overlapping web messages once', async ({ page }) => {
  const builder = new StatsBuilder(year, 'UTC')
  const ts = Date.UTC(year, 1, 1, 12)
  builder.add({ source: 'codex', kind: 'prompt', sessionKey: 'cli', ts, phraseHits: { thanks: 1 } })
  builder.setCoverage('codex', { from: year + '-02-01', to: year + '-02-01' })
  const stats = { kind: 'yearwoven.stats', schemaVersion: 1, tool: 'yearwoven', generatedAt: new Date(ts).toISOString(),
    machine: 'synthetic', raw: builder.result() }
  const gpt = archive([{ id: 'gpt', mapping: { node: { message: {
    id: 'one', author: { role: 'user' }, create_time: ts / 1000,
    content: { content_type: 'text', parts: ['Show me how to draw a bird'] },
  } } } }], 'gpt.zip')
  await page.goto(url)
  const file = { name: 'stats.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(stats)) }
  await page.locator('#year').fill(String(year - 1))
  await page.locator('#files').setInputFiles(file)
  await expect(page.locator('#status')).toContainText('same year')
  await page.locator('#year').fill(String(year))
  await page.locator('#files').setInputFiles([claude(), gpt, claude(), file])
  await expect(page.locator('#caption')).toContainText('3 sessions')
  await page.locator('#customize').click()
  await expect(page.locator('#digest')).toHaveValue(/draw a bird/)
  const digest = JSON.parse(await page.locator('#digest').inputValue())
  expect(digest.samples).toHaveLength(2)
  expect(digest.available).toContain('thanks')
})

test('cancel stops a worker and a new file can be selected after empty or invalid inputs', async ({ page }) => {
  await page.goto(url)
  const input = page.locator('#files')
  const large = claude(12000)
  const started = page.waitForEvent('worker')
  await input.setInputFiles(large)
  const closed = (await started).waitForEvent('close')
  await expect.poll(() => page.locator('#bytes').evaluate(el => (el as HTMLProgressElement).value)).toBeGreaterThan(0)
  expect(await page.locator('#bytes').evaluate(el => (el as HTMLProgressElement).max)).toBe(large.buffer.length)
  await page.locator('#cancel').click()
  await closed
  await input.setInputFiles(archive([{ wrong: true }]))
  await expect(page.locator('#status')).toContainText('Could not read')
  await input.setInputFiles(claude(1, year - 1))
  await expect(page.locator('#status')).toContainText('No activity')
  await page.locator('#year').fill(String(year - 1))
  await input.setInputFiles(claude(1, year - 1))
  await expect(page.locator('#caption')).toContainText('1 session')
})

test('file limits are checked before a worker starts', async ({ page }) => {
  await page.goto(url)
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mobile' })
    Object.defineProperty(File.prototype, 'size', { get() { return this.name === 'huge.zip' ? 3 * 1024 ** 3 : 110 * 1024 ** 2 } })
  })
  const workers: string[] = []
  page.on('worker', worker => workers.push(worker.url()))
  await page.locator('#files').setInputFiles(claude())
  await expect.soft(page.locator('#status')).toHaveText('Use a desktop browser for large exports.')
  await page.locator('#files').setInputFiles({ ...claude(), name: 'huge.zip' })
  await expect(page.locator('#status')).toContainText('2 GB')
  expect(workers).toEqual([])
})
