import type { Dial } from './woven/dial.js'
import type { SceneVM } from '../core/viewmodel.js'
import type { Copy } from './type.js'
import type { Grid, Rect } from './woven/grid.js'

// All coordinates, including text padding and pointer positions, use 1080 units
// on the short side. Only the screen reserves space for the overlay controls.
export function viewport(width: number, height: number, cssShort?: number, reveal = false) {
  const scale = Math.min(width, height) / 1080
  const w = width / scale, h = height / scale
  const px = cssShort ? 1080 / cssShort : 0
  const top = Math.max(64, (reveal && px && w / px <= 540 ? 136 : 86) * px)
  const footer = h - Math.max(78, 91 * px)
  const bottom = footer - 60
  const noteY = footer - 36 - 24 * Math.max(1, px)
  return { w, h, top, bottom, footer, noteY, scale, exporting: cssShort === undefined, wide: w / h >= 1.32, tall: h / w >= 1.32 }
}

export type View = ReturnType<typeof viewport>
export interface Label {
  text: string
  x: number
  y: number
  size: number
  width?: number
  bold?: boolean
  align?: CanvasTextAlign
  ink?: number
  delay?: number
}
export interface Plan {
  dial?: Dial
  grid: Grid
  area: Rect
  labels: Label[]
  frames?: (Rect & { delay: number })[]
}

export function compose(vm: SceneVM, grid: Grid, view: View, copy: Copy): Plan {
  const { w, h, top, bottom, wide, tall } = view
  const { id } = vm
  const content = bottom - top
  const center = (top + bottom) / 2
  const ring = id === 'cover' || id === 'fuel'
  // Keep the square's art and chart ticks in one coordinate system.
  const artY: Record<string, number> = { title: 245, rhythm: 648, badges: 590, rapidFire: 752, bigOne: 702 }
  const cy = ring ? 525 : artY[id] ?? 715
  let factor = Math.min(content / 895, (w - 128) / 940)
  let x = w / 2, y = center + (cy - 515) * factor
  let area: Rect
  if (wide || tall) {
    const side = wide ? Math.min(w * .46, content * 1.18) : w - 120
    const artH = ring ? 965 : id === 'badges' || id === 'rhythm' ? 705 : 535
    factor = Math.min(side / 940, (wide ? content : content * .56) / artH)
    x = wide ? w * .74 : w / 2
    y = wide ? center : top + content * .295
    area = wide
      ? { x: 74, y: top + content * .1, w: w * .46 - 82, h: content * .8 }
      : { x: 76, y: top + content * .56, w: w - 152, h: content * .42 }
  } else {
    if (w === h && top === 64) {
      factor = 1
      y = cy
    }
    const r = grid.calm
    area = { x: x + (r.x - 540) * factor, y: y + (r.y - cy) * factor, w: r.w * factor, h: r.h * factor }
  }
  if (id === 'fuel' && copy.details && copy.details.length > 1) {
    const target = 160 + copy.details.length * (tall ? 44 : 32)
    const height = Math.min(content, Math.max(area.h, target))
    if (tall) {
      const space = content - height
      factor = Math.min(factor, space / 965)
      y = top + space / 2
      area.y = top + space
    } else {
      area.y = center - height / 2
    }
    area.h = height
  }
  const mapX = (v: number) => x + (v - 540) * factor
  const mapY = (v: number) => y + (v - cy) * factor
  grid.labels = undefined
  grid.width = w
  grid.height = h
  grid.cellW *= factor
  grid.cellH *= factor
  for (const cell of grid.cells) {
    cell.x = mapX(cell.x)
    cell.y = mapY(cell.y)
  }
  grid.calm = area
  const labels = (copy.labels ?? []).map(l => ({
    ...l, x: mapX(l.x * 1080), y: mapY(l.y * 1080), size: Math.max(24, (l.size ?? 24) * factor, tall && id !== 'badges' ? 32 : 0),
    width: l.width && l.width * factor,
  }))
  return { grid, area, labels }
}
