import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'

try {
  execFileSync('pngquant', ['--version'])
} catch (error) {
  if (error.code !== 'ENOENT') throw error
  console.error('Install pngquant on your PATH before running pnpm screenshots.')
  process.exit(1)
}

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
  // Serve only the fixture viewer, without a listening port.
  await page.route('**/*', route => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/story') return route.fulfill({ contentType: 'text/html', body: story })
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

  const mark = await readFile('docs/brand/yearwoven-mark.svg', 'base64')
  const probe = spawnSync('pngquant', ['--version'])
  const missing = probe.error?.code === 'ENOENT'
  if (probe.error && !missing) throw probe.error
  if (missing) console.warn('pngquant not found. Saving smaller PNGs without palette compression.')
  for (const [name, input] of images) {
    const png = Buffer.from(input)
    if (png.readUInt32BE(16) !== 1080 || png.readUInt32BE(20) !== 1080)
      throw new Error('Expected 1080 × 1080 for ' + name)

    // Add the README mark beside the export footer. Half-size full-color
    // cards fit the same budget when palette compression is unavailable.
    const rendered = await page.evaluate(async ({ data, mark, size }) => {
      const image = new Image()
      const logo = new Image()
      image.src = 'data:image/png;base64,' + data
      logo.src = 'data:image/svg+xml;base64,' + mark
      await Promise.all([image.decode(), logo.decode()])
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.scale(size / 1080, size / 1080)
      ctx.drawImage(image, 0, 0)
      ctx.drawImage(logo, 16, 984, 36, 36)
      return canvas.toDataURL().split(',')[1]
    }, { data: png.toString('base64'), mark, size: missing ? 540 : 1080 })
    const card = Buffer.from(rendered, 'base64')
    images.set(name, missing ? card : execFileSync('pngquant', ['--strip', '--nofs', '256', '-'], { input: card }))
  }
  const bytes = [...images.values()].reduce((sum, png) => sum + png.length, 0)
  if (bytes > 3_000_000) throw new Error(`Screenshots exceed 3 MB (${bytes} bytes)`)
  await mkdir(folder, { recursive: true })
  for (const [name, png] of images) await writeFile(`${folder}/${name}.png`, png)
  console.log(`Saved ${images.size} screenshots (${bytes} bytes) to ${folder}`)
} finally {
  await browser.close()
}
