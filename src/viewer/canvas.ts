import type { Grid } from './woven/grid.js'
import { colours, PAPER, TEXT } from './woven/palette.js'

export interface Bounds { left: number; right: number; top: number; bottom: number }

const ids = new Map<string, number>()
for (const { shades } of colours) {
  for (const colour of shades) if (!ids.has(colour)) ids.set(colour, ids.size)
}

// A fixed paper texture keeps settled frames identical across replays.
let paper: CanvasPattern | null
function paperTexture(ctx: CanvasRenderingContext2D) {
  if (paper) return paper
  const tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const surface = tile.getContext('2d')!
  surface.fillStyle = PAPER
  surface.fillRect(0, 0, tile.width, tile.height)
  const pixels = surface.getImageData(0, 0, tile.width, tile.height)
  let seed = 7919
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = Math.imul(1664525, seed) + 1013904223
    const grain = (seed >>> 29) - 3
    for (let channel = 0; channel < 3; channel++) pixels.data[i + channel] += grain
  }
  surface.putImageData(pixels, 0, 0)
  paper = ctx.createPattern(tile, 'repeat')
  return paper ?? PAPER
}

// Reuse linked lists of cell indices. Only visit colours used in this frame.
export class GlyphCanvas {
  private readonly heads = new Int32Array(ids.size).fill(-1)
  private readonly next: Int32Array
  private readonly used: Int32Array
  private readonly font: string

  constructor(private readonly grid: Grid) {
    this.next = new Int32Array(grid.cells.length)
    this.used = new Int32Array(grid.cells.length)
    this.font = `400 ${grid.cellW * 1.6}px "Geist Mono"`
  }

  draw(ctx: CanvasRenderingContext2D, zones: Bounds[] = []) {
    const { cells, cols, cellW, rows, cellH } = this.grid
    let count = 0
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]
      if (c.ch === ' ') continue
      if (c.alpha > .15 && zones.some(z => c.x >= z.left && c.x <= z.right && c.y >= z.top && c.y <= z.bottom)) continue
      const id = ids.get(c.color)!
      if (this.heads[id] === -1) this.used[count++] = id
      this.next[i] = this.heads[id]
      this.heads[id] = i
    }

    ctx.save()
    ctx.globalAlpha = 1
    ctx.fillStyle = paperTexture(ctx)
    ctx.fillRect(0, 0, this.grid.width ?? cols * cellW, this.grid.height ?? rows * cellH)
    ctx.font = this.font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let b = 0; b < count; b++) {
      const id = this.used[b]
      const head = this.heads[id]
      this.heads[id] = -1
      ctx.fillStyle = cells[head].color
      for (let i = head; i !== -1; i = this.next[i]) {
        const c = cells[i]
        ctx.globalAlpha = c.alpha
        ctx.fillText(c.ch, c.x, c.y)
      }
    }
    const labels = this.grid.labels
    if (labels) {
      ctx.fillStyle = TEXT
      ctx.globalAlpha = .6
      for (let i = 0; i < labels.length; i++) {
        const label = labels[i]
        if (!label.text) continue
        ctx.fillText(label.text, label.x, label.y, label.maxWidth)
      }
    }
    ctx.restore()
  }
}
