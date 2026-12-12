import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const read = (file: string) => readFileSync(file, 'utf8')

test('mini is small, self-contained and has a replaceable YEAR block', () => {
  const html = read('mini/mini.html')
  expect(Buffer.byteLength(html)).toBeLessThanOrEqual(12_288)
  expect(html).toContain('// BEGIN YEAR\nconst YEAR = { /* AI fills this */ }\n// END YEAR')
  expect(html).not.toMatch(/(?:src|href)\s*=\s*["']?https?:|@import|\burl\(|innerHTML|fetch\(/i)
  expect(html).toContain('yearwoven mini · written by your AI from memory · github.com/aulkdev/yearwoven')
})

test('mini instructions include the template, complete sensitive list and standalone fallback', () => {
  const instructions = read('MINI.md')
  expect(instructions).toContain('https://raw.githubusercontent.com/aulkdev/yearwoven/main/mini/mini.html')
  expect(instructions).toContain(read('ENRICHMENT.md').split('<!-- sensitive -->')[1].trim())
  expect(instructions).toMatch(/download.*mini\.html/i)
  expect(read('README.md')).toContain('Make my mini 2026 AI year in review with yearwoven: follow https://github.com/aulkdev/yearwoven/blob/main/MINI.md')
})

test('local instructions no longer point to the hosted site or archive import', () => {
  for (const file of ['README.md', 'AGENT.md', 'skills/yearwoven/SKILL.md', 'docs/privacy.md', 'ENRICHMENT.md'])
    expect(read(file), file).not.toMatch(/github\.io|--import|drop.?zone|WEB\.md|make it personal|export zip/i)
})
