import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const read = (file: string) => readFileSync(file, 'utf8')

test('mini is small, self-contained and has a replaceable YEAR block', () => {
  const html = read('mini/mini.html')
  expect(Buffer.byteLength(html)).toBeLessThanOrEqual(24_576)
  expect(html.split('\n').filter(line => line === 'const YEAR = { /* AI fills this */ }')).toHaveLength(1)
  expect(html).toContain('// BEGIN YEAR\nconst YEAR = { /* AI fills this */ }\n// END YEAR')
  expect(html).not.toMatch(/(?:src|href)\s*=\s*["']?https?:|@import|\burl\(|innerHTML|fetch\(/i)
  expect(html).toContain('yearwoven mini · woven with your AI · github.com/aulkdev/yearwoven')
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

test('mini tells code tools to replace exactly one raw YEAR line and accepts dialog saves', () => {
  const guide = read('MINI.md')
  expect(guide).toMatch(/shell.*code tool.*download.*raw.*curl.*python/i)
  expect(guide).toContain('const YEAR = { /* AI fills this */ }')
  expect(guide).toMatch(/assert.*exactly once.*replace.*in code/i)
  expect(guide).toContain('\\u003c')
  expect(guide).toMatch(/never retype/i)
  expect(guide).toMatch(/right-click.*long-press.*counts as saving/i)
  expect(guide).toMatch(/only if.*cannot.*display/i)
})

test('mini documents the allowed names, month forms and constrained style choices', () => {
  const guide = read('MINI.md')
  expect(guide).toMatch(/public product and tool names.*programming languages/i)
  expect(guide).toMatch(/leave out.*people.*private projects.*repos.*employers.*clients.*identifying/i)
  expect(guide).toMatch(/prefer.*months.*string.*March to May.*arrays/i)
  expect(guide).toMatch(/optional.*style.*mood.*never code/i)
  expect(guide).toMatch(/motif.*weave.*tide.*rings.*rain.*bloom.*grid/)
  expect(guide).toMatch(/palette.*dawn.*ocean.*forest.*neon.*ember.*mono/)
  expect(guide).toMatch(/energy.*calm.*lively/)
})

test('mini explains custom styles and shows a usable example', () => {
  const guide = read('MINI.md')
  for (const key of ['colors', 'focus', 'cards', 'density'])
    expect(guide).toContain('| `' + key + '` |')
  expect(guide).toMatch(/near-black.*mid.*bright/i)
  expect(guide).toMatch(/sparse.*normal.*dense/)
  const example = JSON.parse(guide.split('```json')[1].split('```')[0])
  expect(example.style.colors.length).toBeGreaterThanOrEqual(3)
  expect(example.style.colors.length).toBeLessThanOrEqual(8)
  for (const color of example.style.colors) expect(color).toMatch(/^#[\da-f]{6}$/i)
  expect(example.style).toMatchObject({
    focus: { x: expect.any(Number), y: expect.any(Number) },
    cards: { cover: { motif: expect.any(String) } },
  })
})

test('both mini introductions explain memory settings and the fallback', () => {
  for (const intro of [read('MINI.md').split('## Instructions')[0], read('README.md').split('### In claude.ai or ChatGPT')[1].split('###')[0]]) {
    expect(intro).toMatch(/Claude.*memory and past-chat search.*in settings/i)
    expect(intro).toMatch(/ChatGPT.*memory and reference chat history.*in settings/i)
    expect(intro).toMatch(/off.*ask.*highlights.*only use what you tell it/i)
  }
  expect(read('MINI.md')).toContain('If memory/past chats are unavailable, say so in one sentence and ask for highlights; never fabricate.')
})

test('slide order, precedence and a three-slide example guide the AI', () => {
  const guide = read('MINI.md')
  expect(guide).toMatch(/slides.*cover.*title.*eras.*themes.*rapid.*summary/)
  expect(guide).toMatch(/cards.*before.*slides/)
  const example = JSON.parse(guide.split('```json')[1].split('```')[0])
  expect(example.style.slides).toHaveLength(3)
})
