import type { SceneVM } from '../../core/viewmodel.js'
import { colours, RAMP } from './palette.js'

export interface Cell {
  x: number
  y: number
  ch: string
  color: string
  on: boolean
  delay?: number
  frac: number
  heat: number
  spark: number
  alpha: number
  // Immutable art inputs for replay and export.
  day: number
  sparkMonth: number
  hour: number
  ink: number
  opacity: number
  density: number
}

export interface Rect { x: number; y: number; w: number; h: number }
export interface Grid {
  cols: number
  rows: number
  cellW: number
  cellH: number
  cells: Cell[]
  calm: Rect
  width?: number
  height?: number
  labels?: { text: string; x: number; y: number; maxWidth: number }[]
}

export type ArtFn = (vm: SceneVM, size: number) => Grid

export function angle(dx: number, dy: number) {
  const turns = Math.atan2(dx, -dy) / (2 * Math.PI)
  return turns < 0 ? turns + 1 : turns
}

const ends = [31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]

export function month(day: number, leap = false) {
  if (leap && day >= 59) day--
  let i = 0
  while (day >= ends[i]) i++
  return i
}

export function mark(c: Cell, ink: number, strength: number, opacity = 1) {
  c.on = true
  c.ink = ink
  c.color = colours[ink].shades[0]
  c.opacity = c.alpha = opacity
  c.density = 1 + Math.max(0, Math.min(1, strength)) * 8
  c.ch = RAMP[Math.floor(c.density)]
}

// Geometry is specified in fractions of the square. Cell centres and the
// returned text reservation use backing-canvas pixels, including on HiDPI.
export function grid(size: number, calm: Rect, paint: (c: Cell, u: number, v: number) => void): Grid {
  return field(size, size, 72, 42, calm, (c, u, v) => {
    const behindText = u >= calm.x - .01 && u <= calm.x + calm.w + .01 &&
      v >= calm.y - .014 && v <= calm.y + calm.h + .014
    if (!behindText && insideArt(c, size) && v < .89) paint(c, u, v)
  })
}

export function field(width: number, height: number, cols: number, rows: number, calm: Rect,
  paint: (c: Cell, u: number, v: number) => void): Grid {
  const cellW = width / cols, cellH = height / rows
  const cells: Cell[] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const u = (col + .5) / cols, v = (row + .5) / rows
      const turn = angle(u - .5, v - .5)
      const day = Math.floor(turn * 365)
      const c: Cell = {
        x: u * width, y: v * height, day, sparkMonth: month(day), hour: Math.floor(turn * 24), frac: day / 365,
        on: false, heat: 0, spark: 0, ch: ' ', density: 0, ink: 12,
        color: colours[12].shades[0], opacity: .07, alpha: .07,
      }
      paint(c, u, v)
      cells.push(c)
    }
  }
  return {
    width, height, cols, rows, cellW, cellH, cells,
    calm: { x: calm.x * width, y: calm.y * height, w: calm.w * width, h: calm.h * height },
  }
}

export function insideArt(c: Cell, width: number, height = width) {
  const size = Math.min(width, height)
  return Math.min(c.x, width - c.x) >= 72 * size / 1080 && Math.min(c.y, height - c.y) >= 78 * size / 1080
}

// Responsive plans work in 1080 logical units. ArtFn returns backing pixels.
export function squareGrid(grid: Grid, size: number) {
  const scale = size / 1080
  for (const cell of grid.cells) { cell.x *= scale; cell.y *= scale }
  grid.cellW *= scale
  grid.cellH *= scale
  grid.width = grid.height = size
  for (const key of ['x', 'y', 'w', 'h'] as const) grid.calm[key] *= scale
  return grid
}
