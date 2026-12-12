// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import type { SceneVM } from '../../src/core/viewmodel.js'
import { loadFonts } from '../../src/viewer/fonts.js'
import { WovenAnimator, type Intro } from '../../src/viewer/woven/animator.js'
import { arts } from '../../src/viewer/woven/arts.js'
import type { Cell, Grid } from '../../src/viewer/woven/grid.js'
import { MONTHS, RAMP } from '../../src/viewer/woven/palette.js'

const vm = (data: SceneVM['data'], mode: SceneVM['mode'] = 'public'): SceneVM =>
  ({ id: 'cover', mode, data, texts: {} })
const year = (days = 365) => arts.fingerprint(vm({
  daily: Array.from({ length: 365 }, (_, i) => Number(i < days)),
}), 1080)
const on = (grid: Grid) => grid.cells.filter(c => c.on)
const animate = (grid: Grid, intro: Intro = 'sweep', reducedMotion = false, seed = 42) =>
  new WovenAnimator(grid, intro, { reducedMotion, seed })
const glyphs = (grid: Grid) => grid.cells.map(c => c.ch).join('')

test('fingerprint: on-cell count increases with active days; zero-activity fixture → no on-cells', () => {
  expect(on(year(0))).toHaveLength(0)
  expect(on(year(90)).length).toBeGreaterThan(0)
  expect(on(year()).length).toBeGreaterThan(on(year(90)).length)
  expect([...new Set(on(year()).map(c => c.color))].sort()).toEqual([...MONTHS].sort())
})

test('arrival: at t=0 all on-cells blank; at t=2.7s settled() is true', () => {
  const grid = year()
  const a = animate(grid)
  a.frame(0, null)
  expect(on(grid).every(c => c.ch === ' ')).toBe(true)
  expect(a.settled()).toBe(false)
  const first = on(grid).find(c => c.frac === 0)!
  a.frame(2600 / 28, null)
  expect(first.alpha).toBeCloseTo(.75)
  expect(first.ch).not.toBe(' ')
  expect(on(grid).some(c => c.ch === ' ')).toBe(true)
  a.frame(2700, null)
  expect(a.settled()).toBe(true)
  expect(on(grid).every(c => c.alpha === 1 && RAMP.indexOf(c.ch) >= 3)).toBe(true)
})

test('hover never changes off-cell alpha except via spark, and spark decays below .05 within 60 frames', () => {
  const grid = year(0)
  const a = animate(grid)
  let spark: Cell | undefined
  for (let i = 0; i < 120 && !spark; i++) {
    a.frame(2700 + i * 16, { x: 540, y: 120 })
    expect(grid.cells.every(c => c.spark || c.alpha === .07)).toBe(true)
    spark = grid.cells.find(c => c.spark > 0)
  }
  expect(spark?.alpha).toBeCloseTo(.93)
  expect(MONTHS).toContain(spark!.color)
  expect(RAMP.slice(3, 8)).toContain(spark!.ch)
  for (let i = 0; i < 60; i++) a.frame(4800 + i * 16, null)
  expect(spark!.spark).toBe(0)
  expect(spark!.alpha).toBe(.07)
})

test('on-cell ripple uses the eased heat, distance and time', () => {
  const grid = arts.fingerprint(vm({ daily: [2, ...Array(364).fill(1)] }), 1080)
  const a = animate(grid)
  a.settle()
  const c = on(grid).find(cell => RAMP.indexOf(cell.ch) < 9)!
  const base = RAMP.indexOf(c.ch)
  const color = c.color
  a.frame(1000 * (6.5 * Math.PI) / 7, c)
  expect(c.heat).toBeCloseTo(.18)
  expect(c.ch).toBe(RAMP[base + 1])
  expect(c.color).not.toBe(color)
  a.frame(3000, null)
  expect(c.heat).toBeCloseTo(.18 * .94)
})

test('reducedMotion: settled immediately; frame() with a pointer leaves glyphs unchanged', () => {
  const grid = year()
  const a = animate(grid, 'sweep', true)
  expect(a.settled()).toBe(true)
  const before = glyphs(grid)
  for (let i = 0; i < 30; i++) a.frame(4000 + i * 16, on(grid)[0])
  expect(glyphs(grid)).toBe(before)
  expect(grid.cells.every(c => !c.heat && !c.spark)).toBe(true)
})

test('deterministic: same seed + vm → identical settled glyphs even after idle and hover', () => {
  const grid = year()
  const a = animate(grid, 'resolve')
  const reference = year()
  animate(reference, 'resolve', true)
  for (let i = 0; i < 60; i++) a.frame(i * 100, on(grid)[0])
  expect(glyphs(grid)).not.toBe(glyphs(reference))
  a.settle()
  expect(grid.cells).toEqual(reference.cells)
  const other = year()
  animate(other, 'resolve', true, 43)
  expect(glyphs(other)).not.toBe(glyphs(reference))
})

test('clock fills hours with a wrapping, exclusive-end peak window', () => {
  const grid = arts.clock(vm({ hours: Array(24).fill(1), peakHours: [23, 2] }), 1080)
  animate(grid, 'fillHours', true)
  expect(new Set(on(grid).map(c => c.frac)).size).toBe(24)
  expect(on(grid).every(c => c.frac >= 23 / 24 || c.frac < 2 / 24
    ? c.color === '#ff7a59' : c.color === '#f3eee4' && c.alpha === .22)).toBe(true)
})

test('bands, monthly bars, badge rings and public clusters leave the text area clear', () => {
  const wave = arts.wave(vm({ eras: [{ from: '2026-04-01' }, { from: '2026-10-01' }] }), 1080)
  const bars = arts.bars(vm({ months: [1, 0, 3] }), 1080)
  const medals = arts.medals(vm({ badges: [{ value: 7 }, { value: 100 }] }), 1080)
  const stars = arts.constellation(vm({ projectCount: 2, projects: [{ label: 'example' }] }), 1080)
  expect(stars).toEqual(arts.constellation(vm({ projectCount: 2 }), 1080))
  expect(new Set(on(wave).map(c => c.color))).toEqual(new Set([MONTHS[3], MONTHS[9]]))
  expect(new Set(on(bars).map(c => c.color))).toEqual(new Set([MONTHS[0], MONTHS[2]]))
  for (const grid of [wave, bars, medals, stars, year(), arts.clock(vm({ hours: [1] }), 1080)]) {
    const { x, y, w, h } = grid.calm
    expect(Math.min(x, y, 1080 - x - w, 1080 - y - h)).toBeGreaterThanOrEqual(64)
    expect(on(grid).length).toBeGreaterThan(0)
    expect(on(grid).every(c => c.x < x || c.x > x + w || c.y < y || c.y > y + h)).toBe(true)
  }
})

test('fonts load both local sources and register only after decoding', async () => {
  const add = vi.fn()
  vi.stubGlobal('FontFace', class {
    constructor(readonly family: string, readonly source: string | ArrayBuffer) {}
    async load() { return this }
  })
  Object.defineProperty(document, 'fonts', { configurable: true, value: { add } })
  try {
    const buffer = new ArrayBuffer(4)
    await loadFonts({ bricolage: buffer, geist: 'data:font/woff2;base64,AAAA' })
    expect(add.mock.calls.map(([face]) => face.family)).toEqual(['Bricolage Grotesque', 'Geist Mono'])
    expect(add.mock.calls[0][0].source).toBe(buffer)
    expect(add.mock.calls[1][0].source).toContain('url(')
  } finally {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(document, 'fonts')
  }
})

test('roll and rise order by grid index, resolve varies with the seed', () => {
  const grid = year()
  const i = grid.cols * 3 + 5
  animate(grid, 'roll')
  expect(grid.cells[i].frac).toBe(5 / grid.cols)
  animate(grid, 'rise')
  expect(grid.cells[i].frac).toBe(1 - 3 / grid.rows)
  animate(grid, 'resolve')
  const frac = grid.cells[i].frac
  animate(grid, 'resolve', false, 44)
  expect(grid.cells[i].frac).not.toBe(frac)
})

test('idle drift starts only after the hold and settle restores the export', () => {
  const grid = year()
  const a = animate(grid)
  a.settle()
  const still = glyphs(grid)
  a.frame(3500, null)
  expect(glyphs(grid)).toBe(still)
  let changed = false
  for (let i = 1; i <= 20; i++) {
    a.frame(3500 + i * 16, null)
    if (glyphs(grid) !== still) changed = true
  }
  expect(changed).toBe(true)
  a.settle()
  expect(glyphs(grid)).toBe(still)
})

test('only reveal clusters use labels, and positions depend on the label', () => {
  const stars = (label: string, mode: SceneVM['mode']) =>
    arts.constellation(vm({ projectCount: 1, projects: [{ label }] }, mode), 540)
  expect(stars('example', 'public').labels).toBeUndefined()
  const reveal = stars('example', 'reveal')
  expect(reveal.labels?.[0].text).toBe('example')
  expect(reveal.labels?.[0].x).not.toBe(stars('demo', 'reveal').labels?.[0].x)
})

test('bars derive monthly totals from showingUp daily counts including leap day', () => {
  const daily = Array(366).fill(0)
  daily[59] = 4
  daily[60] = 8
  const bars = arts.bars(vm({ daily }), 1080)
  expect(bars).toEqual(arts.bars(vm({ months: [0, 4, 8] }), 1080))
  expect(new Set(on(bars).map(c => c.color))).toEqual(new Set([MONTHS[1], MONTHS[2]]))
})

test('the 160 px falloff and wave phase scale with canvas size', () => {
  for (const size of [540, 1080]) {
    const grid = arts.fingerprint(vm({ daily: Array(365).fill(1) }), size)
    const a = animate(grid)
    const c = on(grid).find(cell => cell.color === MONTHS[0])!
    const pointer = { x: c.x + 80 * size / 1080, y: c.y }
    a.frame(1000 * (6.5 * Math.PI + 80 * .055) / 7, pointer)
    expect(c.heat).toBeCloseTo(.18 * .5 ** 1.5, 6)
    expect(c.color).toBe('rgb(255,126,94)')
  }
})

test('all arts accept empty data and reserve a valid calm rectangle', () => {
  for (const art of Object.values(arts)) {
    const grid = art(vm({}), 1080)
    animate(grid).settle()
    const { x, y, w, h } = grid.calm
    expect(Math.min(x, y, w, h, 1080 - x - w, 1080 - y - h)).toBeGreaterThanOrEqual(64)
  }
})

test('malformed dates and absent labels do not break a frame', () => {
  for (const from of ['2026-99-01', 'bad-date', '2026-00-01'])
    animate(arts.wave(vm({ eras: [{ from }] }), 1080)).settle()
  expect(arts.constellation(vm({ projects: [{}] }, 'reveal'), 1080).labels).toEqual([])
})

test('late cells finish their arrival and cooling keeps the last wave origin', () => {
  const grid = year()
  const a = animate(grid)
  const c = on(grid).find(cell => cell.frac > .99)!
  a.frame(2599, null)
  expect(c.alpha).toBeGreaterThan(.99)
  const pointer = { x: c.x + 80, y: c.y }
  a.frame(2800, pointer)
  a.frame(1000 * (6.5 * Math.PI + 80 * .055) / 7, null)
  expect(c.color).not.toBe(MONTHS[c.ink])
  expect(c.heat).toBeCloseTo(.18 * .5 ** 1.5 * .94)
})

test('paused ripple reaches twice as far and holds full palette ink for 300 ms', () => {
  const grid = year()
  const a = animate(grid)
  const c = on(grid)[0]
  c.opacity = .4
  const pointer = { x: c.x + 200, y: c.y }
  const crest = (200 * .055 + Math.PI / 2) / .007
  a.frame(2600, null)
  a.frame(2600, pointer, crest)
  expect(c.heat).toBeGreaterThan(.03)
  expect(c.color).toBe(MONTHS[c.ink])
  expect(c.alpha).toBe(1)
  a.frame(2600, null, crest + 275)
  expect(c.alpha).toBe(1)
  a.frame(2600, null, crest + 310)
  expect(c.alpha).toBe(.4)
})

test('the peak wedge keeps lighter hours dense without filling empty hours', () => {
  const hours = [10, 2, 0, ...Array(21).fill(1)]
  const cells = on(arts.clock(vm({ hours, peakHours: [0, 3] }), 1080))
  const quiet = cells.filter(c => c.hour === 1)
  expect(quiet.length).toBeGreaterThan(1)
  expect(quiet.every(c => c.density >= 7 && c.opacity === 1)).toBe(true)
  expect(cells.some(c => c.hour === 2)).toBe(false)
})
