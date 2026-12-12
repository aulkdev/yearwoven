import { number } from '../../core/copy.js'
import type { Stats } from '../../core/types.js'
import type { SceneVM } from '../../core/viewmodel.js'
import type { Label, Plan, View } from '../layout.js'
import { INTRO_MS } from './animator.js'
import { angle, field, mark } from './grid.js'
import { MONTHS, PAPER, TEXT } from './palette.js'

const day = 1440
const turn = Math.PI * 2
const windMs = 2000
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (minute: number) => pad(Math.floor(minute / 60) % 24) + ':' + pad(minute % 60)

export function duration(minutes: number, ms: number) {
  const total = Math.round(minutes * Math.min(1, ms / windMs))
  if (total < 60) return total || ms < windMs ? total + 'm' : '< 1m'
  return Math.floor(total / 60) + 'h ' + pad(total % 60) + 'm'
}

function spool(session: Stats['longestSession'], x: number, y: number, r: number) {
  const { minutes, start, activity, elapsedMinutes } = session
  const first = start ? Number(start.slice(11, 13)) * 60 + Number(start.slice(14)) : 0
  const span = Math.max(elapsedMinutes ?? 0, minutes)
  const ink = start ? Number(start.slice(5, 7)) - 1 : 2
  const pitch = Math.min(.09, .18 * day / span)
  function point(minute: number, radius = r * (.78 - pitch * minute / day)) {
    const theta = turn * ((first + minute) % day) / day
    return { x: x + radius * Math.sin(theta), y: y - radius * Math.cos(theta), radius }
  }
  const knots = (activity ?? []).flatMap((count, i) => {
    if (!count || i * 15 > span) return []
    const minute = (i * 15 + Math.min(span, (i + 1) * 15)) / 2
    return [{ count, minute, ...point(minute) }]
  })
  // Separate nearby clocks along the rim, including at the midnight seam.
  const gap = (span % day + day / 2) % day - day / 2
  const shift = Math.sign(gap || 1) * Math.max(0, 130 - Math.abs(gap)) / 2
  const ends = start ? [0, span].map((minute, i) => ({
    minute, text: clock(first + Math.round(minute)), ink: i ? 5 : 1,
    label: point(minute + (i ? shift : -shift), r * 1.025),
  })) : []
  return { x, y, r, first, ink, point, minutes, span, knots, ends }
}

export type Dial = ReturnType<typeof spool>

export function dialPlan(vm: SceneVM, view: View): Plan {
  const session = vm.data.longestSession as Stats['longestSession']
  const { w, h, top, bottom, tall } = view
  const { line, biggest } = vm.texts
  const detail = line && line !== biggest ? line : ''
  const step = tall ? 55 : 39
  const room = bottom - top - (detail ? 2 : 1) * step
  const r = Math.max(1, Math.min((w - 288) / 2, room / 2.22))
  const x = w / 2, y = top + room / 2
  const dial = spool(session, x, y, r)
  const size = Math.max(24, r * .081)
  const prompts = number(session.prompts) + (session.prompts === 1 ? ' prompt' : ' prompts')
  const labels: Label[] = [
    { text: session.lowerBound && vm.mode === 'reveal' ? 'Your longest session · at least' : 'Your longest session', x, y: y - r * .237, size, width: r * .94 },
    { text: (session.elapsedMinutes ? 'active · ' : '') + prompts, x, y: y + r * .228, size, width: r * .9, ink: dial.ink },
    { text: 'Biggest day · ' + biggest, x, y: y + room / 2 + step / 2, size: step * .7, width: w - 144 },
  ]
  if (session.project) labels.push({ text: 'in ' + session.project, x, y: y + r * .36, size, width: r * .8 })
  if (detail) labels.push({ text: detail, x, y: bottom - step / 2, size: step * .66, width: w - 144 })
  for (const { text, label, ink, minute } of dial.ends) {
    labels.push({ text, x: label.x, y: label.y, size: size * 1.2, ink, width: r * .32, delay: minute ? windMs - 250 : 0 })
  }
  for (const hour of [0, 6, 12, 18]) {
    const p = dial.point(hour * 60 - dial.first, r)
    if (dial.ends.every(({ label }) => Math.hypot(label.x - p.x, label.y - p.y) > r * .42))
      labels.push({ text: pad(hour), x: p.x, y: p.y, size })
  }

  const area = { x: x - r * .56, y: y - r * .4, w: r * 1.12, h: r * .8 }
  const calm = { x: area.x / w, y: area.y / h, w: area.w / w, h: area.h / h }
  const cell = Math.max(8, r / 36)
  const grid = field(w, h, Math.round(w / cell), Math.round(h / (1.55 * cell)), calm, c => {
    const dx = (c.x - x) / r, dy = (c.y - y) / r
    const radius = Math.hypot(dx, dy)
    if (radius < .81 || radius > 1.02) return
    const phase = angle(dx, dy)
    const hour = phase * 24
    // Two alternating bands cross between the 24 hour marks.
    const weave = .062 * Math.sin(hour * Math.PI)
    const edge = Math.abs(Math.abs(radius - .91) - Math.abs(weave))
    const tick = Math.abs(hour - Math.round(hour)) < .066
    const ink = (dial.ink + Math.floor(phase * 12)) % 12
    // Resolve the rim ahead of the finishing shimmer. Sweep uses days as its phase.
    c.day = 230 * ((phase + 1 - dial.first / day) % 1)
    if (tick) mark(c, 12, .8, .72)
    else if (edge < .04) mark(c, ink, .4 + .6 * (1 - edge / .04), (radius - .91) * weave > 0 ? .9 : .42)
    else mark(c, ink, .32, .25)
  })
  return { grid, area, labels, dial }
}

export function drawThread(ctx: CanvasRenderingContext2D, dial: Dial, ms: number) {
  const { span, r, point, knots, ink, ends } = dial
  const progress = Math.min(1, ms / windMs)
  const head = span * progress
  // Bound the work even for a conversation reopened over many months.
  const steps = Math.min(4096, Math.ceil(head / 5))
  const width = r * Math.min(.015, .18 * day / span)
  const color = MONTHS[ink]
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = 1
  function strand(from: number, to: number, count: number) {
    ctx.beginPath()
    const a = point(from)
    ctx.moveTo(a.x, a.y)
    for (let i = 1; i <= count; i++) {
      const p = point(from + (to - from) * i / count)
      ctx.lineTo(p.x, p.y)
    }
  }
  function stroke(color: string, thickness: number) {
    ctx.strokeStyle = color
    ctx.lineWidth = thickness
    ctx.stroke()
  }
  function bead(p: { x: number; y: number }, radius: number, color: string) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, radius, 0, turn)
    ctx.fillStyle = color
    ctx.fill()
  }
  strand(0, head, steps)
  ctx.shadowBlur = 14
  ctx.shadowColor = color
  stroke(color, width * 1.8)
  ctx.shadowBlur = 0
  stroke(TEXT, width * .56)

  const shine = (ms - windMs) / (INTRO_MS - windMs)
  if (shine >= 0 && shine < 1) {
    const from = Math.max(0, shine * 1.4 - .4), to = Math.min(1, shine * 1.4)
    strand(span * from, span * to, Math.ceil((to - from) * steps))
    ctx.shadowColor = TEXT
    ctx.shadowBlur = 20
    stroke(TEXT, width * 1.8)
    ctx.shadowBlur = 0
  }
  for (const knot of knots) {
    if (knot.minute > head) break
    const size = r * Math.min(.033, .012 + .006 * Math.log2(knot.count + 1))
    bead(knot, size + 2, PAPER)
    bead(knot, size, color)
    bead(knot, size * .5, TEXT)
  }
  for (const end of ends) {
    if (end.minute > head) continue
    const p = point(end.minute)
    const color = MONTHS[end.ink]
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    const dx = end.label.x - p.x, dy = end.label.y - p.y
    const reach = 1 - Math.min(.18 * r / Math.abs(dx), .085 * r / Math.abs(dy))
    ctx.lineTo(p.x + dx * reach, p.y + dy * reach)
    stroke(color, 2)
    bead(p, r * .032, PAPER)
    bead(p, r * .024, color)
  }
  if (progress < 1) {
    ctx.shadowColor = TEXT
    ctx.shadowBlur = 20
    bead(point(head), r * .026, TEXT)
  }
  ctx.restore()
}
