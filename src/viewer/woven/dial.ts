import { number } from '../../core/copy.js'
import { maxLaps } from '../../core/session.js'
import type { Stats } from '../../core/types.js'
import type { SceneVM } from '../../core/viewmodel.js'
import type { Label, Plan, View } from '../layout.js'
import { angle, field, mark } from './grid.js'
import { MONTHS, PAPER, TEXT } from './palette.js'

const day = 1440
const markerRadius = .032
const turn = Math.PI * 2
const windMs = 2500
const shimmerMs = 600
export const dialIntroMs = windMs + shimmerMs
const wind = (ms: number) => 1 - (1 - Math.min(1, ms / windMs)) ** 2
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (minute: number) => pad(Math.floor(minute / 60) % 24) + ':' + pad(minute % 60)

export function duration(minutes: number, ms: number) {
  const total = Math.round(minutes * wind(ms))
  if (total < 60) return total || ms < windMs ? total + 'm' : '< 1m'
  return Math.floor(total / 60) + 'h ' + pad(total % 60) + 'm'
}

function spool(session: Stats['longestSession'], x: number, y: number, r: number) {
  const { minutes, start, activity } = session
  const first = start ? Number(start.slice(11, 13)) * 60 + Number(start.slice(14)) : 0
  // Saved yearbooks can also carry uncapped elapsed time. Wind the duration shown.
  const extra = Math.max(0, Math.ceil(minutes / day) - maxLaps)
  // Omit whole turns so the final clock still lands on the right hour.
  const span = extra ? (maxLaps - 1) * day + (minutes % day || day) : minutes
  const ink = start ? Number(start.slice(5, 7)) - 1 : 2
  const count = Math.ceil(span / day)
  const pitch = Math.min(.09, .24 / Math.max(1, count - 1))
  const width = r * Math.min(.026, pitch * .34)
  const laps = Array.from({ length: count }, (_, i) => ({
    from: i * day, to: Math.min(span, (i + 1) * day),
    radius: r * (.79 - pitch * i), ink: (ink + i) % MONTHS.length,
  }))
  const lapAt = (minute: number) => laps[Math.min(count - 1, Math.floor(minute / day))]
  function point(minute: number, radius = lapAt(minute).radius) {
    const theta = turn * ((first + minute) % day) / day
    return { x: x + radius * Math.sin(theta), y: y - radius * Math.cos(theta), radius }
  }
  // Saved traces use elapsed quarters. For capped sessions without an
  // explicit elapsed time, the last bin still gives a lower bound.
  const source = activity ?? []
  const elapsed = session.elapsedMinutes ?? (source.length - 1) * 15
  const compressed = elapsed > minutes
  // A partial quarter would crowd the last stitch against the end marker.
  const quarters = Math.max(1, Math.floor(minutes / 15))
  const bins = compressed ? Array<number>(Math.min(quarters, source.length)).fill(0) : source.slice()
  if (compressed) {
    for (const [i, prompts] of source.entries()) {
      // Map bin centers, including an event exactly at the elapsed endpoint.
      const slot = Math.min(quarters - 1, Math.floor((i + .5) * 15 / elapsed * quarters))
      bins[slot] += prompts
    }
  }
  const midpoint = (i: number) => (i * 15 + Math.min(span, (i + 1) * 15)) / 2
  // Fold the omitted tail of day seven onto the preceding turn at the
  // same clock positions, combining stitches that share a quarter.
  if (extra) {
    let firstOmitted = Math.ceil(span / 15)
    if (compressed && start) {
      // Include remapped quarters hidden by the end marker in the fold.
      const end = point(span)
      while (firstOmitted * 15 > laps[count - 1].from) {
        const p = point(midpoint(firstOmitted - 1))
        if (Math.hypot(p.x - end.x, p.y - end.y) > markerRadius * r) break
        firstOmitted--
      }
    }
    for (let i = firstOmitted; i < bins.length; i++)
      bins[i - day / 15] += bins[i]
    bins.splice(firstOmitted)
  }
  const markers = compressed && start ? [point(0), point(span)] : []
  function clearMarkers(minute: number) {
    // Stay on the same lap and move less than one bin to preserve stitch order.
    const lap = lapAt(minute)
    for (let offset = 0; offset < 15; offset++) {
      for (const candidate of [minute - offset, minute + offset]) {
        if (candidate < lap.from || candidate >= lap.to) continue
        const p = point(candidate)
        if (markers.every(m => Math.hypot(p.x - m.x, p.y - m.y) > markerRadius * r)) return candidate
      }
    }
    return minute
  }
  const knots = bins.flatMap((count, i) => {
    if (!count || i * 15 > span) return []
    const mapped = compressed && !extra
      ? span * (i + 1) / (quarters + 1)
      : midpoint(i)
    const minute = markers.length ? clearMarkers(mapped) : mapped
    return [{ count, minute, ink: lapAt(minute).ink, ...point(minute) }]
  })
  // Separate nearby clocks along the rim, including at the midnight seam.
  const gap = (span % day + day / 2) % day - day / 2
  const shift = Math.sign(gap || 1) * Math.max(0, 130 - Math.abs(gap)) / 2
  const ends = start ? [0, span].map((minute, i) => ({
    minute, text: clock(first + Math.round(minute)), ink: i ? 5 : 1,
    label: point(minute + (i ? shift : -shift), r * 1.26),
  })) : []
  return { x, y, r, first, ink, point, minutes, span, knots, ends, laps, width, extra }
}

export type Dial = ReturnType<typeof spool>

export function bigOneDetail(vm: SceneVM) {
  const { line, biggest } = vm.texts
  return line && line !== biggest && !vm.data.repeatsBiggest ? line : ''
}

export function dialPlan(vm: SceneVM, view: View): Plan {
  const session = vm.data.longestSession as Stats['longestSession']
  const { w, h, top, bottom, tall } = view
  const { biggest } = vm.texts
  const detail = bigOneDetail(vm)
  const step = tall ? 55 : 39
  const room = bottom - top - (detail ? 2 : 1) * step
  const r = Math.max(1, Math.min((w - 128) / 2.86, room / 2.7))
  const x = w / 2, y = top + room / 2
  const dial = spool(session, x, y, r)
  const size = Math.max(24, r * .081)
  const prompts = number(session.prompts) + (session.prompts === 1 ? ' prompt' : ' prompts')
  const labels: Label[] = [
    { text: session.lowerBound && vm.mode === 'reveal' ? 'Your longest session · at least' : 'Your longest session', x, y: y - r * .237, size, width: r * .94 },
    { text: prompts, x, y: y + r * .228, size, width: r * .9, ink: dial.ink },
    { text: 'Biggest day · ' + biggest, x, y: y + room / 2 + step / 2, size: step * .7, width: w - 144 },
  ]
  if (dial.extra) labels.push({ text: '+' + dial.extra + (dial.extra === 1 ? ' day' : ' days'), x, y: y - r * .37, size, width: r * .65, ink: dial.ink })
  if (session.project) labels.push({ text: 'in ' + session.project, x, y: y + r * .36, size, width: r * .68 })
  if (detail) labels.push({ text: detail, x, y: bottom - step / 2, size: step * .66, width: w - 144 })
  for (const { text, label, ink, minute } of dial.ends) {
    labels.push({ text, x: label.x, y: label.y, size: size * 1.2, ink, width: r * .32, delay: minute ? windMs - 250 : 0 })
  }
  for (const hour of [0, 6, 12, 18]) {
    const p = dial.point(hour * 60 - dial.first, r)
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
  const { span, r, point, knots, ends, laps, width } = dial
  const progress = wind(ms)
  const head = span * progress
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = 1
  function strand(from: number, to: number, radius: number) {
    ctx.beginPath()
    const a = point(from, radius)
    ctx.moveTo(a.x, a.y)
    const steps = Math.ceil((to - from) / 5)
    for (let i = 1; i <= steps; i++) {
      const p = point(from + (to - from) * i / steps, radius)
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
  const shine = (ms - windMs) / shimmerMs
  for (const lap of laps) {
    if (lap.from >= head) break
    strand(lap.from, Math.min(lap.to, head), lap.radius)
    ctx.shadowBlur = width
    ctx.shadowColor = MONTHS[lap.ink]
    stroke(MONTHS[lap.ink], width)
    ctx.shadowBlur = 0
    stroke(TEXT, width * .24)
    if (shine > 0 && shine < 1) {
      const from = Math.max(lap.from, span * (shine * 1.4 - .4))
      const to = Math.min(lap.to, span * shine * 1.4)
      if (from >= to) continue
      strand(from, to, lap.radius)
      ctx.shadowColor = TEXT
      ctx.shadowBlur = 20
      stroke(TEXT, width)
      ctx.shadowBlur = 0
    }
  }
  for (const knot of knots) {
    if (knot.minute > head) break
    const size = width * Math.min(1.2, .5 + .2 * Math.log2(knot.count + 1))
    bead(knot, size + width * .18, PAPER)
    bead(knot, size, MONTHS[knot.ink])
    bead(knot, size * .5, TEXT)
  }
  for (const end of ends) {
    if (end.minute > head) continue
    const p = point(end.minute)
    const color = MONTHS[end.ink]
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    const dx = end.label.x - p.x, dy = end.label.y - p.y
    // Stop the leader before the hour text when the two clocks align.
    const nearTick = Math.abs(Math.sin(2 * turn * (dial.first + end.minute) / day)) < .36
    const reach = nearTick ? (.89 * r - p.radius) / (1.26 * r - p.radius)
      : 1 - Math.min(.18 * r / Math.abs(dx), .085 * r / Math.abs(dy))
    ctx.lineTo(p.x + dx * reach, p.y + dy * reach)
    stroke(color, 2)
    bead(p, r * markerRadius, PAPER)
    bead(p, r * .024, color)
  }
  if (progress < 1) {
    ctx.shadowColor = TEXT
    ctx.shadowBlur = 20
    bead(point(head), r * .026, TEXT)
  }
  ctx.restore()
}
