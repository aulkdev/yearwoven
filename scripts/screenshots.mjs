import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'

// Match playwright.config.ts when Chromium is installed inside the repository.
const cache = 'node_modules/.cache/ms-playwright'
if (existsSync(cache)) process.env.PLAYWRIGHT_BROWSERS_PATH ??= cache
const { chromium } = await import('@playwright/test')

const folder = 'docs/screenshots'
const scenes = ['cover', 'rapidFire-1', 'title', 'summary', 'topModels', 'eras']
const book = JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
const template = await readFile('dist/viewer.html', 'utf8')
const story = template.replace('__YEARBOOK__', () => JSON.stringify(book).replaceAll('<', '\\u003c'))

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  // Serve only the fixture viewer and local production site, without a listening port.
  await page.route('**/*', route => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/story') return route.fulfill({ contentType: 'text/html', body: story })
    if (pathname === '/index.html' || pathname.startsWith('/assets/'))
      return route.fulfill({ path: 'dist-site' + pathname })
    return route.abort()
  })
  await page.goto('https://yearwoven.test/story')
  await page.locator('canvas[data-scene="cover"]').waitFor()
  await page.getByRole('button', { name: 'Share images' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Public', { exact: true }).waitFor()
  await dialog.getByRole('button', { name: 'Select all' }).click()
  const ready = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Download' }).click()
  const download = await ready
  const zip = unzipSync(await readFile(await download.path()))
  const images = new Map()
  for (const scene of scenes) {
    const png = zip[`yearwoven-${book.meta.year}-${scene}.png`]
    if (!png) throw new Error('Missing export for ' + scene)
    images.set(scene, png)
  }

  await page.goto('https://yearwoven.test/index.html')
  await page.waitForFunction(() => document.fonts.size >= 2)
  await page.evaluate(() => document.fonts.ready)
  images.set('landing', await page.screenshot())
  for (const [name, input] of images) {
    const png = execFileSync('pngquant', ['--strip', '--nofs', '256', '-'], { input })
    if (name !== 'landing' && (png.readUInt32BE(16) !== 1080 || png.readUInt32BE(20) !== 1080))
      throw new Error('Expected 1080 × 1080 for ' + name)
    images.set(name, png)
  }
  const bytes = [...images.values()].reduce((sum, png) => sum + png.length, 0)
  if (bytes >= 2_000_000) throw new Error(`Screenshots exceed 2 MB (${bytes} bytes)`)
  await mkdir(folder, { recursive: true })
  for (const [name, png] of images) await writeFile(`${folder}/${name}.png`, png)
  console.log(`Saved ${images.size} screenshots (${bytes} bytes) to ${folder}`)
} finally {
  await browser.close()
}
