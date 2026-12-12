import type { SceneVM } from '../core/viewmodel.js'
import type { Scene } from './story.js'
import type { Bounds } from './canvas.js'
import { headlineWidth } from './fonts.js'
import { reservation } from './woven/arts.js'
import { MONTHS, TEXT } from './woven/palette.js'

type Context = CanvasRenderingContext2D
export interface Copy {
  headline: string | string[]
  inks?: number[]
  labels?: { text: string; x: number; y: number; ink?: number; size?: number; width?: number }[]
  details?: string[]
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

const mono = '400 24px "Geist Mono"'
const headline = (size: number) => `800 ${size}px "Bricolage Grotesque"`

function wrap(ctx: Context, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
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
function layout(ctx: Context, vm: SceneVM, copy: Copy) {
  const area = reservation(vm.id)
  const width = area.w * 1080
  const height = area.h * 1080
  ctx.font = mono
  // Each project and its value stays on one row, leaving room for the remainder count.
  const singleRow = vm.id === 'built' || vm.id === 'fuel' || vm.id === 'crew'
  const details = (copy.details ?? []).filter(Boolean)
    .flatMap(line => singleRow ? [line] : wrap(ctx, line, width)).slice(0, Math.floor((height - 110) / 32))
    .map(line => truncate(ctx, line, width))
  const room = height - 52 - (details.length ? 18 + details.length * 32 : 0)
  const variable = headlineWidth(75)
  let size = 24
  let upper = Math.floor(room)
  function measure(px: number) {
    ctx.font = headline(px)
    if (!variable) ctx.fontStretch = 'condensed'
    return Array.isArray(copy.headline) ? copy.headline : wrap(ctx, copy.headline, width)
  }
  while (size < upper) {
    const mid = Math.ceil((size + upper) / 2)
    const rows = measure(mid)
    if (mid * rows.length <= room && rows.every(l => ctx.measureText(l).width <= width)) size = mid
    else upper = mid - 1
  }
  const lines = measure(size).slice(0, Math.max(1, Math.floor(room / size))).map(l => truncate(ctx, l, width))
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
  return { width, height, size, lines, details, x: area.x * 1080, y: area.y * 1080 }
}

export function personaParts(text: string) {
  const [persona, edition] = text.split(/ (?=\(Claude \+ Codex edition\)$)/)
  return { persona, edition: edition?.slice(1, -1) }
}

const layouts = new WeakMap<SceneVM, ReturnType<typeof layout>>()

export function defineScene(spec: Omit<Scene, 'draw'>): Scene {
  return {
    ...spec,
    draw(ctx, vm, ms, size, art) {
      typeset(ctx, vm, ms, size, spec.copy(vm), art)
    },
  }
}

function typeset(ctx: Context, vm: SceneVM, ms: number, size: number, copy: Copy, art?: (zones: Bounds[]) => void) {
  const scale = size / 1080
  ctx.save()
  ctx.textBaseline = 'middle'
  const box = layouts.get(vm) ?? layout(ctx, vm, copy)
  layouts.set(vm, box)
  const progress = ease(ms)
  const align = copy.align ?? 'center'
  const x = box.x + box.width * (align === 'center' ? .5 : align === 'left' ? 0 : 1)
  let y = box.y + (box.height - box.size * box.lines.length - 42 -
    (box.details.length ? 18 + box.details.length * 32 : 0)) / 2

  // Measure the exact same runs we paint, including the moving width axis,
  // count-up, chart labels and footer. Keep sparks out of the padding too.
  const runs: { text: string; x: number; y: number; font: string; color: string; alpha: number;
    align: CanvasTextAlign; stretch: CanvasFontStretch; width?: number }[] = []
  const zones: Bounds[] = []
  function add(text: string, x: number, y: number, color = TEXT, alpha = .6, width?: number) {
    if (!text) return
    const m = ctx.measureText(text)
    const squeeze = width && m.width > width ? width / m.width : 1
    zones.push({
      left: (x - m.actualBoundingBoxLeft * squeeze - 40) * scale,
      right: (x + m.actualBoundingBoxRight * squeeze + 40) * scale,
      top: (y - m.actualBoundingBoxAscent - 40) * scale,
      bottom: (y + m.actualBoundingBoxDescent + 40) * scale,
    })
    runs.push({ text, x, y, color, alpha, width, font: ctx.font, align: ctx.textAlign, stretch: ctx.fontStretch })
  }
  ctx.textAlign = align
  ctx.font = mono
  add((copy.kicker ?? vm.texts.heading).toUpperCase(), x, y + 14, TEXT, .6, box.width)
  y += 42

  const variable = headlineWidth(100 - progress * 25)
  ctx.font = headline(box.size)
  if (!variable) ctx.fontStretch = progress < .25 ? 'normal' : progress < .75 ? 'semi-condensed' : 'condensed'
  for (const [i, line] of box.lines.entries()) {
    const value = copy.count ? countUp(line, progress) : line
    const ink = copy.inks?.[i] ?? (/\d/.test(line) || i === box.lines.length - 1 && vm.id === 'title' ? copy.accent : undefined)
    add(value, x, y + box.size * .49 + (1 - progress) * 10, ink === undefined ? TEXT : MONTHS[ink], 1, box.width)
    y += box.size
  }

  ctx.font = mono
  y += 18
  for (const line of box.details) {
    add(copy.countDetails ? countUp(line, progress) : line, x, y + 16, TEXT, .6, box.width)
    y += 32
  }
  ctx.textAlign = 'center'
  for (const label of copy.labels ?? []) {
    ctx.font = label.size ? `400 ${label.size}px "Geist Mono"` : mono
    add(label.text, label.x * 1080, label.y * 1080, label.ink === undefined ? TEXT : MONTHS[label.ink], label.ink === undefined ? .75 : 1, label.width)
  }
  ctx.font = mono
  if (vm.coverageNote) add(vm.coverageNote, 540, 973)
  ctx.textAlign = 'left'
  add('make yours · yearwoven', 64, 1002)
  add('yearwoven', 64 + ctx.measureText('make yours · ').width, 1002, TEXT, 1)
  ctx.textAlign = 'right'
  add('github.com/aulkdev/yearwoven', 1016, 1002, TEXT, .52)

  art?.(zones)
  ctx.scale(scale, scale)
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
