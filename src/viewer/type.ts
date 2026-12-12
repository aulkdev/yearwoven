import { dialPlan, drawThread, duration } from './woven/dial.js'
import type { SceneVM } from '../core/viewmodel.js'
import type { Scene } from './story.js'
import type { Bounds } from './canvas.js'
import { headlineWidth } from './fonts.js'
import { boardPlan } from './board.js'
import { arts } from './woven/arts.js'
import { compose, viewport, type Plan, type View } from './layout.js'
import type { Rect } from './woven/grid.js'
import { INTRO_MS } from './woven/animator.js'
import { MONTHS, TEXT } from './woven/palette.js'

type Context = CanvasRenderingContext2D
export interface Copy {
  headline: string | string[]
  inks?: number[]
  labels?: { text: string; x: number; y: number; ink?: number; size?: number; width?: number }[]
  details?: string[]
  detailInks?: Record<number, number>
  kicker?: string
  accent?: number
  count?: boolean
  countDetails?: boolean
  align?: 'left' | 'center' | 'right'
}

// Solve x(u) first. For control points (.16,1), (.3,1), y(u) = 1 - (1-u)^3.
export function ease(ms: number) {
  if (ms <= 0) return 0
  if (ms >= 1200) return 1
  const x = ms / 1200
  let u = x
  for (let i = 0; i < 6; i++)
    u -= (u * (.48 + u * (-.06 + .58 * u)) - x) / (.48 + u * (-.12 + 1.74 * u))
  return 1 - (1 - u) ** 3
}

function countUp(line: string, progress: number) {
  if (progress === 1) return line
  return line.replace(/\d+(?:,\d{3})*(?:\.\d+)?/g, raw => {
    const decimals = raw.split('.')[1]?.length ?? 0
    return (Number(raw.replaceAll(',', '')) * progress).toLocaleString('en-US', {
      useGrouping: raw.includes(','), maximumFractionDigits: decimals,
    })
  })
}

const labelFont = (size: number) => `400 ${size}px "Geist Mono"`
const headline = (size: number) => `800 ${size}px "Bricolage Grotesque"`

function wrap(ctx: Context, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/ +/)) {
    const next = line ? line + ' ' + word : word
    if (line && ctx.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

function truncate(ctx: Context, line: string, width: number) {
  if (ctx.measureText(line).width <= width) return line
  const chars = Array.from(line)
  while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop()
  return chars.join('') + '…'
}

// Fit the final copy once. Line breaks must stay put through both the
// number roll and the width change, especially in the short burst cards.
function layout(ctx: Context, vm: SceneVM, copy: Copy, area: Rect, small: number) {
  const { w: width, h: height } = area
  const rows = copy.details ?? []
  const breakdown = vm.id === 'fuel' && rows.length > 1
  const step = breakdown ? Math.min(small + 8, Math.max(1, (height - 110) / rows.length)) : small + 8
  const detailSize = Math.min(small, step * .82)
  ctx.font = labelFont(detailSize)
  // Each project and its value stays on one row, leaving room for the remainder count.
  const singleRow = vm.id === 'built' || vm.id === 'fuel' || vm.id === 'crew'
  const details = rows.filter(Boolean)
    .flatMap(line => singleRow ? [line] : wrap(ctx, line.replace(/([A-Z][a-z]{2}) (\d+)$/, '$1\u00a0$2'), width))
    .slice(0, breakdown ? undefined : Math.floor((height - 110) / step))
    .map(line => {
      // Preserve the dollar amount even when the name needs an ellipsis.
      const split = breakdown ? line.lastIndexOf(' · $') : -1
      if (split < 0) return breakdown ? line : truncate(ctx, line.replaceAll('\u00a0', ' '), width)
      const tail = line.slice(split)
      return truncate(ctx, line.slice(0, split), width - ctx.measureText(tail).width) + tail
    })
  const room = height - 52 - (details.length ? 18 + details.length * step : 0)
  const variable = headlineWidth(75)
  let size = 24
  let upper = Math.min(290, Math.floor(room))
  function measure(px: number) {
    ctx.font = headline(px)
    if (!variable) ctx.fontStretch = 'condensed'
    return Array.isArray(copy.headline) ? copy.headline : wrap(ctx, copy.headline.replace(/([A-Z][a-z]{2}) (\d+)$/, '$1\u00a0$2'), width)
  }
  while (size < upper) {
    const mid = Math.ceil((size + upper) / 2)
    const rows = measure(mid)
    if (mid * rows.length <= room && rows.every(l => ctx.measureText(l).width <= width)) size = mid
    else upper = mid - 1
  }
  const lines = measure(size).map(line => line.replaceAll('\u00a0', ' ')).slice(0, Math.max(1, Math.floor(room / size))).map(l => truncate(ctx, l, width))
  // Avoid orphaning the unit (e.g. “times.”) on a second burst line.
  if (vm.id === 'rapidFire' && lines.length === 2) {
    const words = lines[0].split(' ')
    while (words.length > 1) {
      const next = words.at(-1) + ' ' + lines[1]
      if (ctx.measureText(next).width > ctx.measureText(lines[0]).width) break
      words.pop()
      lines[0] = words.join(' ')
      lines[1] = next
    }
  }
  return { width, height, size, lines, details, detailSize, x: area.x, y: area.y, step }
}

export const HOLD_READ_MS = 6000
export const RAPID_READ_MS = 5500

export function prepare(scene: Pick<Scene, 'art' | 'copy'>, vm: SceneVM, view: View) {
  const notes = vm.coverageNote && view.tall && vm.id === 'fuel'
    ? vm.coverageNote.split(/ (?=\()/) : vm.coverageNote ? [vm.coverageNote] : []
  if (notes.length) view = { ...view, bottom: view.noteY - 38 - (notes.length - 1) * 40 }
  const copy = scene.copy(vm)
  if (vm.id === 'rapidFire' && view.exporting) copy.kicker = vm.texts.heading
  const plan = scene.art === 'board' ? boardPlan(vm, view)
    : scene.art === 'dial' && vm.data.longestSession ? dialPlan(vm, view)
    : compose(vm, arts[scene.art](vm, 1080), view, copy)
  return { ...plan, copy, view, notes, board: scene.art === 'board' }
}

export function defineScene(spec: Omit<Scene, 'draw' | 'holdMs' | 'introMs'>): Scene {
  const burst = spec.id === 'rapidFire'
  const introMs = burst ? 550 : INTRO_MS
  return {
    ...spec, introMs, holdMs: introMs + (burst ? RAPID_READ_MS : HOLD_READ_MS),
    draw(ctx, vm, ms, size, art, plan = prepare(spec, vm, viewport(size, size))) {
      typeset(ctx, vm, ms, plan, art)
    },
  }
}

const layouts = new WeakMap<Plan, ReturnType<typeof layout>>()

function typeset(ctx: Context, vm: SceneVM, ms: number, plan: ReturnType<typeof prepare>, art?: (zones: Bounds[]) => void) {
  const { copy, view: { w, footer, tall, scale } } = plan
  const small = tall ? 36 : 24
  const mono = labelFont(small)
  ctx.save()
  ctx.scale(scale, scale)
  ctx.textBaseline = 'middle'
  const box = layouts.get(plan) ?? layout(ctx, vm, plan.board ? { ...copy, details: [] } : copy, plan.area, small)
  layouts.set(plan, box)
  const { step } = box
  const progress = ease(ms)
  const align = copy.align ?? 'center'
  const x = box.x + box.width * (align === 'center' ? .5 : align === 'left' ? 0 : 1)
  let y = box.y + (box.height - box.size * box.lines.length - 42 -
    (box.details.length ? 18 + box.details.length * step : 0)) / 2

  if (vm.id === 'rapidFire') y = box.y + 6

  // Measure the exact same runs we paint, including the moving width axis,
  // count-up, chart labels and footer. Keep sparks out of the padding too.
  const runs: { text: string; x: number; y: number; font: string; color: string; alpha: number;
    align: CanvasTextAlign; stretch: CanvasFontStretch; width?: number }[] = []
  const zones: Bounds[] = []
  function add(text: string, x: number, y: number, color = TEXT, alpha = .6, width?: number) {
    if (!text || !alpha) return
    const m = ctx.measureText(text)
    const squeeze = width && m.width > width ? width / m.width : 1
    zones.push({
      left: x - m.actualBoundingBoxLeft * squeeze - 40,
      right: x + m.actualBoundingBoxRight * squeeze + 40,
      top: y - m.actualBoundingBoxAscent - 40,
      bottom: y + m.actualBoundingBoxDescent + 40,
    })
    runs.push({ text, x, y, color, alpha, width, font: ctx.font, align: ctx.textAlign, stretch: ctx.fontStretch })
  }
  const variable = headlineWidth(100 - progress * 25)
  if (plan.dial) {
    const { minutes, x, y, r } = plan.dial
    ctx.textAlign = 'center'
    ctx.font = headline(r * .31)
    add(duration(minutes, ms), x, y, TEXT, 1, r * 1.03)
  } else if (vm.id !== 'summary') {
    ctx.textAlign = align
    ctx.font = mono
    add((copy.kicker ?? vm.texts.heading).toUpperCase(), x, y + 14, TEXT, .6, box.width)
    y += 42

    ctx.font = headline(box.size)
    if (!variable) ctx.fontStretch = progress < .25 ? 'normal' : progress < .75 ? 'semi-condensed' : 'condensed'
    // Anchor the first visible ink, even when a short fact fits a larger font.
    if (vm.id === 'rapidFire' && box.lines.length)
      y += 14 + ctx.measureText(box.lines[0]).actualBoundingBoxAscent - box.size * .49
    for (const [i, line] of box.lines.entries()) {
      const value = copy.count ? countUp(line, progress) : line
      const ink = copy.inks?.[i]
      const baseline = y + box.size * .49 + (1 - progress) * 10
      const titleEnd = vm.id === 'title' && i === box.lines.length - 1
      const accent = copy.accent
      const match = titleEnd ? value.match(/\S+$/) : vm.id === 'rapidFire'
        ? value.match(/\d+(?:,\d{3})*(?:\.\d+)?[KMB]?/) : null
      if (accent === undefined || !match || ink !== undefined) {
        add(value, x, baseline, ink === undefined ? TEXT : MONTHS[ink], 1, box.width)
      } else {
        const start = match.index!
        const parts = [value.slice(0, start), match[0], value.slice(start + match[0].length)]
        const widths = parts.map(part => ctx.measureText(part).width)
        const total = widths.reduce((a, b) => a + b)
        const scale = Math.min(1, box.width / total)
        let left = x - total * scale / 2
        ctx.textAlign = 'left'
        parts.forEach((part, j) => {
          const width = widths[j] * scale
          add(part, left, baseline, j === 1 ? MONTHS[accent] : TEXT, 1, width)
          left += width
        })
        ctx.textAlign = align
      }
      y += box.size
    }

    ctx.font = labelFont(box.detailSize)
    y += 18
    for (const [i, line] of box.details.entries()) {
      const ink = copy.detailInks?.[i]
      add(copy.countDetails ? countUp(line, progress) : line, x, y + step / 2,
        ink === undefined ? TEXT : MONTHS[ink], ink === undefined ? .6 : 1, box.width)
      y += step
    }
  }
  for (const label of plan.labels) {
    const alpha = Math.min(1, Math.max(0, (ms - (label.delay ?? 0)) / 250))
    ctx.textAlign = label.align ?? 'center'
    ctx.font = label.bold ? headline(label.size) : labelFont(label.size)
    add(label.text, label.x, label.y, label.ink === undefined ? TEXT : MONTHS[label.ink],
      alpha * (label.bold || label.ink !== undefined ? 1 : .75), label.width)
  }
  ctx.textAlign = 'center'
  ctx.font = labelFont(tall ? 30 : 24)
  plan.notes.forEach((note, i) => add(note, w / 2, plan.view.noteY - (plan.notes.length - 1 - i) * 40, TEXT, .65, w - 128))
  ctx.textAlign = 'left'
  add('make yours · ', 64, footer)
  add('yearwoven', 64 + ctx.measureText('make yours · ').width, footer, TEXT, 1)
  ctx.textAlign = 'right'
  add('github.com/aulkdev/yearwoven', w - 64, footer, TEXT, .52)

  art?.(zones)
  if (plan.dial) drawThread(ctx, plan.dial, ms)
  for (const panel of plan.frames ?? []) {
    ctx.globalAlpha = Math.min(1, Math.max(0, (ms - panel.delay) / 250))
    ctx.beginPath()
    ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 26)
    ctx.fillStyle = 'rgba(243,238,228,.026)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(243,238,228,.12)'
    ctx.stroke()
  }
  for (const run of runs) {
    ctx.font = run.font
    if (!variable) ctx.fontStretch = run.stretch
    ctx.textAlign = run.align
    ctx.fillStyle = run.color
    ctx.globalAlpha = run.alpha
    ctx.fillText(run.text, run.x, run.y, run.width)
  }
  ctx.restore()
}
