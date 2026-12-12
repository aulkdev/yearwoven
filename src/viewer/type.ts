import type { SceneVM } from '../core/viewmodel.js'
import { headlineWidth } from './fonts.js'
import { reservation } from './woven/arts.js'
import { MONTHS, TEXT } from './woven/palette.js'

type Context = CanvasRenderingContext2D
interface Copy {
  headline: string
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
  const details = (copy.details ?? []).filter(Boolean)
    .flatMap(line => wrap(ctx, line, width)).slice(0, Math.floor((height - 110) / 32))
    .map(line => truncate(ctx, line, width))
  const room = height - 52 - (details.length ? 18 + details.length * 32 : 0)
  const variable = headlineWidth(75)
  let size = 24
  let upper = Math.floor(room)
  function measure(px: number) {
    ctx.font = headline(px)
    if (!variable) ctx.fontStretch = 'condensed'
    return wrap(ctx, copy.headline, width)
  }
  while (size < upper) {
    const mid = Math.ceil((size + upper) / 2)
    const rows = measure(mid)
    if (mid * rows.length <= room && rows.every(l => ctx.measureText(l).width <= width)) size = mid
    else upper = mid - 1
  }
  const lines = measure(size).slice(0, Math.max(1, Math.floor(room / size))).map(l => truncate(ctx, l, width))
  return { width, height, size, lines, details, x: area.x * 1080, y: area.y * 1080 }
}

export function personaParts(text: string) {
  const [persona, edition] = text.split(/ (?=\(bilingual edition\)$)/)
  return { persona, edition: edition?.slice(1, -1) }
}

const layouts = new WeakMap<SceneVM, ReturnType<typeof layout>>()

export function typeset(ctx: Context, vm: SceneVM, ms: number, size: number, copy: Copy) {
  ctx.save()
  ctx.scale(size / 1080, size / 1080)
  ctx.textBaseline = 'middle'
  const box = layouts.get(vm) ?? layout(ctx, vm, copy)
  layouts.set(vm, box)
  const progress = ease(ms)
  const align = copy.align ?? 'center'
  const x = box.x + box.width * (align === 'center' ? .5 : align === 'left' ? 0 : 1)
  let y = box.y + (box.height - box.size * box.lines.length - 42 -
    (box.details.length ? 18 + box.details.length * 32 : 0)) / 2
  ctx.textAlign = align
  ctx.font = mono
  ctx.fillStyle = TEXT
  ctx.globalAlpha = .6
  ctx.fillText((copy.kicker ?? vm.texts.heading).toUpperCase(), x, y + 14)
  y += 42

  ctx.globalAlpha = 1
  const variable = headlineWidth(100 - progress * 25)
  ctx.font = headline(box.size)
  if (!variable) ctx.fontStretch = progress < .25 ? 'normal' : progress < .75 ? 'semi-condensed' : 'condensed'
  for (const line of box.lines) {
    const value = copy.count ? countUp(line, progress) : line
    ctx.fillStyle = copy.accent !== undefined && (/\d/.test(line) || line === box.lines.at(-1) && vm.id === 'title')
      ? MONTHS[copy.accent] : TEXT
    ctx.fillText(value, x, y + box.size * .49 + (1 - progress) * 10, box.width)
    y += box.size
  }

  ctx.font = mono
  ctx.fillStyle = TEXT
  ctx.globalAlpha = .6
  y += 18
  for (const line of box.details) {
    ctx.fillText(copy.countDetails ? countUp(line, progress) : line, x, y + 16)
    y += 32
  }
  ctx.textAlign = 'center'
  if (vm.coverageNote) ctx.fillText(vm.coverageNote, 540, 973)
  ctx.textAlign = 'left'
  ctx.fillText('make yours · yearwoven', 64, 1002)
  ctx.textAlign = 'right'
  ctx.fillText('github.com/aulkdev/yearwoven', 1016, 1002)
  ctx.restore()
}
