import type { Grid } from './woven/grid.js'
import { colours, PAPER, TEXT } from './woven/palette.js'

const ids = new Map<string, number>()
for (const { shades } of colours) {
  for (const colour of shades) if (!ids.has(colour)) ids.set(colour, ids.size)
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

  draw(ctx: CanvasRenderingContext2D) {
    const { cells, cols, cellW, rows, cellH } = this.grid
    let count = 0
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]
      if (c.ch === ' ') continue
      const id = ids.get(c.color)!
      if (this.heads[id] === -1) this.used[count++] = id
      this.next[i] = this.heads[id]
      this.heads[id] = i
    }

    ctx.save()
    ctx.globalAlpha = 1
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, cols * cellW, rows * cellH)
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
        ctx.fillText(label.text, label.x, label.y, label.maxWidth)
      }
    }
    ctx.restore()
  }
}
