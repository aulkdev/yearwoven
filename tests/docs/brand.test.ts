import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

test('README opens with the MIT-licensed viewer mark', () => {
  const read = (file: string) => readFileSync(file, 'utf8')
  expect(read('README.md').split('# yearwoven')[0].trim()).toMatch(
    /^<div align="center">\s*<img src="docs\/brand\/yearwoven-mark.svg"[^>]* width="96">$/)
  const mark = read('src/viewer/index.html').match(/<svg class="mark".*?<\/svg>/)![0]
  expect(read('docs/brand/yearwoven-mark.svg').trim()).toBe(mark
    .replace('class="mark" aria-hidden="true"', 'xmlns="http://www.w3.org/2000/svg"')
    .replace('width="22" height="22"', 'width="96" height="96"'))
  expect(read('docs/brand/README.md')).toContain('MIT')
})
