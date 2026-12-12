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
  await expect(page.locator('#copy')).toBeEnabled()
  await expect(page.locator('#digest textarea').first()).toHaveValue(/sourdough/)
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
  await page.locator('h1').dispatchEvent('dragover', { dataTransfer })
  await expect(page.locator('#dropzone')).toHaveClass('over')
  await page.locator('h1').dispatchEvent('drop', { dataTransfer })
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'cover')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'showingUp')
  await page.locator('#reveal').click()
  await expect(page.locator('#notice')).toContainText('details from your chats')
  await page.getByText('Keep public').click()
  const worker = page.workers()[0].url()
  expect(worker).toMatch(/^blob:/)
  expect(requests.filter(r => r !== url && r !== worker && !r.startsWith(url + 'assets/'))).toEqual([])
  expect(errors).toEqual([])
})

test('copy digest ≤ 30 KB; edited digest is what gets copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
  await story(page, 600)
  const excerpts = page.locator('#digest textarea')
  await expect(excerpts.first()).toBeHidden()
  await page.locator('#copy').click()
  await expect(page.locator('#feedback')).toContainText('✓')
  const original = await page.evaluate(() => navigator.clipboard.readText())
  const raw = original.split('My digest\n')[1].trim()
  expect(Buffer.byteLength(raw)).toBeLessThanOrEqual(30_000)
  const expected = JSON.parse(raw)
  await page.locator('#review').click()
  await excerpts.first().fill('edited')
  await page.locator('#digest button').nth(1).click()
  expected.samples[0].text = 'edited'
  expected.samples.splice(1, 1)
  await page.locator('#copy').click()
  await expect(page.locator('#feedback')).toContainText('✓')
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  const core = (await readFile('ENRICHMENT.md', 'utf8')).split('<!-- core:start -->')[1].split('<!-- core:end -->')[0].trim()
  expect(copied).toContain(core)
  expect(copied).not.toMatch(/apply|AGENT\.md|terminal|enrichment\.json|\bfiles?\b/i)
  expect(JSON.parse(copied.split('My digest\n')[1])).toEqual(expected)
  const download = page.waitForEvent('download')
  await page.getByText('Download .txt').click()
  expect(await readFile(await (await download).path(), 'utf8')).toBe(copied)
})

test('paste fenced enrichment → eras scene appears', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await story(page)
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  for (const [input, message] of [['bad answer', "doesn't look"], ['{"schemaVersion":1,"topics":[{}', 'cut off'],
    ['a'.repeat(262145), 'too long']]) {
    await page.locator('#answer').fill(input)
    await page.locator('#apply').click()
    await expect(page.locator('#problem')).toContainText(message)
    await expect(page.locator('#problem')).not.toContainText(/schemaVersion|KB/)
    await expect(page.locator('#answer')).toHaveAttribute('aria-invalid', 'true')
  }
  expect(errors).toEqual(['Error', 'Error', 'Error'])
  await page.locator('#review').click()
  await page.getByText('Remove', { exact: true }).click()
  await apply(page)
  await expect(page.locator('#changes')).toContainText(/✓ Your story is personalised: 1 era, top topics.*counted/)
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
  await page.locator('#reset').click()
  await page.getByText('Keep story').click()
  await expect(page.locator('main')).toBeVisible()
  await page.locator('#reset').click()
  await page.locator('#restart button[value=reset]').click()
  await expect(page.locator('#dropzone')).toBeVisible()
  await expect(page.locator('#answer')).toHaveValue('')
  await expect(page.locator('#digest')).toBeEmpty()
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

test('merges Claude, ChatGPT and CLI stats, counting overlapping web messages once', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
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
  await page.locator('#copy').click()
  await expect(page.locator('#feedback')).toContainText('✓')
  const digest = JSON.parse((await page.evaluate(() => navigator.clipboard.readText())).split('My digest\n')[1])
  expect(JSON.stringify(digest.samples)).toContain('draw a bird')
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
  await page.locator('#year').fill(String(year))
  await input.setInputFiles(claude(1, year - 1))
  await expect(page.locator('#status')).toContainText('No activity')
  await page.locator('#year').fill(String(year - 1))
  await input.setInputFiles(claude(1, year - 1))
  await expect(page.locator('#caption')).toContainText('1 active day')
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

test('worker inherits connect-src and never reaches the network', async ({ page, context }) => {
  const requests: string[] = []
  await context.route('https://example.com/**', route => {
    requests.push(route.request().url())
    return route.fulfill({ body: 'unexpected', headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  await page.goto(url)
  const started = page.waitForEvent('worker')
  await page.locator('#files').setInputFiles(claude())
  await expect(page.locator('#caption')).toContainText(String(year))
  const result = await (await started).evaluate(async () => {
    const blocked = new Promise<string>(resolve => {
      self.addEventListener('securitypolicyviolation', event => resolve(event.effectiveDirective), { once: true })
      setTimeout(() => resolve('missing violation'), 1500)
    })
    try { await fetch('https://example.com') } catch { return blocked }
    return 'allowed'
  })
  expect.soft(result).toBe('connect-src')
  expect(requests).toEqual([])
})

test('busiest year wins, with a choice of detected years on an empty selection', async ({ page }) => {
  await page.goto(url)
  const file = archive([{ uuid: 'years', chat_messages: [2022, 2022, 2024].map((y, i) => ({
    uuid: String(i), sender: 'human', created_at: y + '-05-01T10:00:00Z', text: 'A new conversation ' + i,
  })) }])
  await page.locator('#files').setInputFiles(file)
  await expect(page.locator('#caption')).toContainText('2022')
  await page.locator('#reset').click()
  await page.locator('#year').fill('2023')
  await page.locator('#files').setInputFiles(file)
  await expect(page.locator('#years button')).toHaveText(['2022', '2024'])
  await page.getByRole('button', { name: '2024' }).click()
  await expect(page.locator('#caption')).toContainText('2024')
})

test('sample works offline and share stays in the mobile navigation row', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await context.setOffline(true)
  await page.getByText('See an example year').click()
  await expect(page.getByText('Sample data')).toBeVisible()
  await expect(page.locator('#caption')).toContainText('2026')
  const share = (await page.locator('#share').boundingBox())!
  expect(share.y).toBe((await page.locator('#next').boundingBox())!.y)
  expect(share.x + share.width).toBeLessThanOrEqual(360)
})

test('topic counting failures do not blame the reply or log its contents', async ({ page }) => {
  await story(page)
  const errors: string[] = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.workers()[0].evaluate(() => {
    const test = RegExp.prototype.test
    RegExp.prototype.test = function (text) {
      if (text.startsWith('Help me bake')) throw new RangeError(text)
      return test.call(this, text)
    }
  })
  const topics = [{ label: 'Bread', category: 'Cooking', match: ['sourdough'] }]
  await page.locator('#answer').fill(JSON.stringify({ schemaVersion: 1, topics, eras: [], rapidFire: [] }))
  await page.locator('#apply').click()
  await expect(page.locator('#problem')).toContainText('fewer topics')
  await expect(page.locator('#answer')).not.toHaveAttribute('aria-invalid', 'true')
  expect(errors).toEqual(['RangeError'])
})

test('the cover keeps its controls before interaction, even offline', async ({ page, context }) => {
  await page.clock.install()
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await context.setOffline(true)
  await page.locator('#files').setInputFiles(claude())
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'cover')
  await page.clock.fastForward(5500)
  await expect(page.locator('main')).not.toHaveClass('idle')
  await page.clock.fastForward(3500)
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'showingUp')
  await page.clock.fastForward(4500)
  await expect(page.locator('main')).toHaveClass('idle')
})

test('duplicate ready and late progress do not boot twice or repeat a pending digest', async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        this.addEventListener('message', event => {
          if (event.data.type === 'ready' && event.isTrusted)
            this.dispatchEvent(new MessageEvent('message', { data: event.data }))
        })
      }
      postMessage(message: { type: string }) {
        if (message.type !== 'digest') return super.postMessage(message)
        const root = document.documentElement
        root.dataset.requests = String(Number(root.dataset.requests ?? 0) + 1)
        this.dispatchEvent(new MessageEvent('message', { data: { type: 'progress', bytes: 1, total: 1 } }))
        window.addEventListener('release', () => super.postMessage(message), { once: true })
      }
    }
  })
  await page.goto(url)
  await page.locator('#files').setInputFiles(claude())
  await page.locator('#customize').click()
  await page.locator('#personal [aria-label=Close]').click()
  await page.locator('#customize').click()
  await expect(page.locator('html')).toHaveAttribute('data-requests', '1')
  await expect(page.locator('#apply')).toBeDisabled()
  await page.evaluate(() => window.dispatchEvent(new Event('release')))
  await expect(page.locator('#copy')).toBeEnabled()
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'showingUp')
})

test('renamed conversation arrays still stream from the first byte', async ({ page }) => {
  await page.goto(url)
  const rows = [{ uuid: 'first', chat_messages: [{ uuid: 'msg', sender: 'human',
    created_at: '2026-02-20T12:00:00Z', text: 'Learn something new' }] }]
  await page.locator('#files').setInputFiles({ name: 'conversations (1).json', mimeType: 'application/json',
    buffer: Buffer.from(' \n' + JSON.stringify(rows)) })
  await expect(page.locator('main canvas')).toHaveAttribute('data-scene', 'cover')
})

test('digest editor enforces Unicode and byte limits after edits', async ({ page }) => {
  await story(page, 600)
  await page.locator('#review').click()
  const excerpt = page.locator('#digest textarea').first()
  await excerpt.fill('a'.repeat(121))
  await expect(page.locator('#copy')).toBeDisabled()
  await expect(page.locator('#save')).toBeDisabled()
  await expect(page.locator('#capacity')).toContainText('120')
  await excerpt.fill('🪡'.repeat(120))
  await expect(page.locator('#copy')).toBeDisabled()
  await expect(page.locator('#capacity')).toContainText('bytes over')
  await excerpt.fill('edited')
  await expect(page.locator('#copy')).toBeEnabled()
  await expect(page.locator('#save')).toBeEnabled()
  await expect(page.locator('#capacity')).toContainText('bytes left')
})

test('site validates imported yearbooks, rebuilds badge text and displays overlap', async ({ page }) => {
  await page.goto(url)
  const book = JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
  book.meta.overlap = true
  book.stats.badges[0].name = 'ops@example.com'
  const open = () => page.locator('#files').setInputFiles({ name: 'yearbook.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(book)) })
  const original = book.stats.sessions
  book.stats.sessions = 'ops@example.com'
  await open()
  await expect(page.locator('#status')).toContainText('Could not read')
  book.stats.sessions = original
  await open()
  await expect(page.locator('#overlap')).toContainText('doubled')
  await page.setViewportSize({ width: 360, height: 800 })
  await expect(page.locator('#customize')).toBeHidden()
  const note = (await page.locator('#overlap').boundingBox())!
  const controls = (await page.locator('#share').boundingBox())!
  expect(controls.y - note.y - note.height).toBeGreaterThanOrEqual(4)
  expect(controls.y - note.y).toBeLessThan(30)
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('#caption')).toContainText('Centurion')
  await expect(page.locator('#caption')).not.toContainText('example.com')
})

test('footer discloses independence and trademarks', async ({ page }) => {
  await page.goto(url)
  await expect(page.locator('footer')).toContainText(/independent.*trademarks/i)
  for (const name of ['fflate', '@streamparser/json'])
    expect(await page.locator('[data-license="third-party"]').textContent()).toContain(name)
})
