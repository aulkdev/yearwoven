import { GlyphCanvas, type Bounds } from '../canvas.js'
import { insideArt, type Grid } from './grid.js'
import { colours, MONTHS, RAMP, TEXT } from './palette.js'

export const INTRO_MS = 2600
export type Intro = 'sweep' | 'fillHours' | 'roll' | 'resolve' | 'rise' | 'settled'
interface Options { reducedMotion: boolean; seed: number }
const noise = '·:;+=*#%@<>/\\|{}[]~^'

// Mulberry32. Keep motion independent of the number of frames before export.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let n = Math.imul(seed ^ seed >>> 15, seed | 1)
    n ^= n + Math.imul(n ^ n >>> 7, n | 61)
    return ((n ^ n >>> 14) >>> 0) / 2 ** 32
  }
}

export class WovenAnimator {
  private readonly arrivalMs: number
  private readonly base: Uint8Array
  private readonly brightUntil: Float64Array
  private readonly sparks: Uint8Array
  private readonly next: () => number
  private readonly canvas: GlyphCanvas
  private origin?: { x: number; y: number; scale?: number }
  private lastMs?: number
  private complete = false

  constructor(private readonly grid: Grid, private readonly intro: Intro, private readonly opts: Options) {
    const { cells, cols, rows } = grid
    this.canvas = new GlyphCanvas(grid)
    // Keep every stagger inside the same entrance, including the final noise phase.
    const lastStart = cells.reduce((max, c) => Math.max(max, c.delay ?? 0), 0)
    this.arrivalMs = INTRO_MS - lastStart - 180
    this.base = new Uint8Array(cells.length)
    this.brightUntil = new Float64Array(cells.length)
    this.sparks = new Uint8Array(cells.length)
    this.next = random(opts.seed ^ 0x51f15e)
    const glyph = random(opts.seed)
    const order = random(opts.seed ^ 0x9e3779b9)
    cells.forEach((c, i) => {
      this.base[i] = c.on ? Math.min(9, Math.floor(c.density + glyph() - .35)) : Math.floor(glyph() * 3)
      switch (intro) {
        case 'sweep': c.frac = c.day / 365; break
        case 'fillHours': c.frac = c.hour / 24; break
        case 'roll': c.frac = (i % cols) / cols; break
        case 'rise': c.frac = 1 - Math.floor(i / cols) / rows; break
        case 'resolve': c.frac = order(); break
      }
    })
    this.settle()
    if (!opts.reducedMotion && intro !== 'settled') {
      this.complete = false
      this.frame(0, null)
    }
  }

  settled() { return this.complete }

  settle() {
    this.brightUntil.fill(0)
    this.lastMs = undefined
    this.complete = true
    const cells = this.grid.cells
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]
      c.heat = c.spark = 0
      c.ch = RAMP[this.base[i]]
      c.color = colours[c.ink].shades[0]
      c.alpha = c.opacity
    }
  }

  frame(tMs: number, pointer: { x: number; y: number; scale?: number } | null, hoverMs = tMs) {
    if (this.opts.reducedMotion) return
    const frozen = this.lastMs === tMs || this.intro === 'settled'
    this.lastMs = tMs
    if (pointer) this.origin = pointer
    const t = tMs / 1000
    const sweep = this.intro === 'settled' ? 1 : Math.min(1, tMs / INTRO_MS)
    this.complete = sweep === 1
    const { cells, cols, cellW } = this.grid
    const radius = frozen ? 320 : 160
    const scale = this.origin?.scale ?? 1080 / (cols * cellW)
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]
      const d = this.origin ? Math.hypot(c.x - this.origin.x, c.y - this.origin.y) * scale : Infinity
      const target = pointer && d < radius ? (1 - d / radius) ** 1.5 : 0
      if (frozen && !target && !c.heat && !c.spark) continue
      c.heat += (target - c.heat) * (target > c.heat ? .18 : .06)
      if (c.heat < .001) c.heat = 0
      const base = this.base[i]
      if (!c.on) {
        if (!c.spark && c.heat > .15 && insideArt(c, this.grid.width ?? cols * cellW, this.grid.height) && this.next() < .023 * c.heat) {
          c.spark = 1
          this.sparks[i] = 3 + Math.floor(this.next() * 5)
          c.color = MONTHS[c.sparkMonth]
        }
        if (c.spark) {
          c.spark *= .93
          if (c.spark < .05) {
            c.spark = 0
            c.color = TEXT
          }
          c.ch = RAMP[c.spark ? this.sparks[i] : base]
          c.alpha = c.spark || .07
        }
        continue
      }

      c.alpha = c.opacity
      c.color = colours[c.ink].shades[0]
      // Reserve the last fourteenth for the final cells to finish resolving.
      const local = c.delay === undefined ? sweep * 14 - c.frac * 13
        : (tMs - c.delay - c.frac * this.arrivalMs) / 180
      if (!this.complete && (t <= 0 || local < 0)) {
        c.ch = ' '
      } else if (!this.complete && local < 1) {
        c.ch = noise[Math.floor(this.next() * noise.length)]
        c.alpha *= .5 + .5 * local
      } else if (c.heat > .03) {
        const wave = Math.sin(hoverMs * .007 - d * .055)
        const pulse = wave * c.heat
        c.ch = RAMP[Math.max(1, Math.min(9, Math.round(base + pulse * 6 + c.heat * .75)))]
        if (frozen && wave > .5) this.brightUntil[i] = hoverMs + 300
        if (hoverMs < this.brightUntil[i]) {
          c.color = MONTHS[c.ink] ?? TEXT
          c.alpha = 1
          c.ch = RAMP[Math.max(7, RAMP.indexOf(c.ch))]
        } else c.color = colours[c.ink].lighten(Math.max(0, pulse) * .45)
      } else if (!frozen && t > 3.5 && this.next() < .0008) {
        c.ch = noise[Math.floor(this.next() * noise.length)]
      } else {
        c.ch = RAMP[base]
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, zones?: Bounds[]) { this.canvas.draw(ctx, zones) }
}
