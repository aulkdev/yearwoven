import { expect, test, type Page } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import type { Yearbook } from '../../src/core/yearbook.js'

export async function openStory(page: Page, fixture = 'synthetic') {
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
