import { board } from '../board.js'
import type { SceneId } from '../../core/viewmodel.js'
import { angle, grid, mark, month, type ArtFn } from './grid.js'

const centre = { x: .32, y: .37, w: .36, h: .26 }
const above = { x: .08, y: .1, w: .84, h: .3 }

// The type layer shares the art's actual reservation, including wider hero layouts.
export function reservation(id: SceneId) {
  switch (id) {
    case 'cover': return centre
    case 'rhythm': return { ...above, h: .17 }
    case 'title': return { x: .12, y: .392, w: .76, h: .42 }
    case 'badges': return { ...above, y: .065, h: .14 }
    case 'built': return { ...above, y: .065, h: .369 }
    case 'summary': case 'fuel': return { x: .205, y: .26, w: .59, h: .425 }
    case 'rapidFire': return { ...above, h: .38 }
    default: return above
  }
}

const fingerprint: ArtFn = ({ id, data }, size) => {
  if (id === 'title') return sky(size, Number(data.sunHour ?? 12))
  const daily = (data.daily ?? []) as number[]
  const peak = Math.max(1, ...daily)
  const leap = daily.length === 366
  const highlight = data.highlight
  return grid(size, reservation(id), (c, u, v) => {
    const dy = id === 'bigOne' ? v - .65 : v - (id === 'cover' ? .5 : .475)
    const turn = angle(u - .5, dy)
    c.day = Math.floor(turn * 365)
    c.sparkMonth = month(c.day, leap)
    // Keep 365 angular bins. In leap years the last ray spans both final days.
    const r = Math.hypot(u - .5, dy)
    if (id === 'bigOne' && typeof highlight === 'number' && r > .09 && r < .24) {
      // A single day is narrower than a glyph. Include cells within one
      // half diagonal of the ray, including those across the January seam.
      const delta = Math.abs(turn - (highlight + .5) / 365)
      if (Math.min(delta, 1 - delta) * 2 * Math.PI * r < .014) {
        mark(c, month(highlight, leap), 1)
        return
      }
    }
    const count = daily[c.day] + (leap && c.day === 364 ? daily[365] : 0)
    if (!count) return
    const activity = Math.min(1, count / peak)
    if (id === 'bigOne') {
      if (r > .09 && r < .13 + activity * .09) mark(c, 12, activity, .22)
    } else {
      const inner = id === 'cover' ? .23 : .315
      const depth = ((id === 'cover' ? .423 : .404) - inner) * (.36 + activity * .64)
      const distance = (r - inner) / depth
      if (distance > 0 && distance < 1)
        mark(c, c.sparkMonth, (.48 + activity * .52) * (1 - .6 * distance ** 2))
    }
  })
}

// A single horizon, with the arc and palette tied to the busiest window.
function sky(size: number, hour: number) {
  const night = hour < 5
  const palette = night ? [8, 7, 6, 5] : hour < 9 ? [11, 0, 1, 2] : hour < 18 ? [5, 4, 3, 2] : [8, 10, 11, 0]
  return grid(size, reservation('title'), (c, u, v) => {
    const x = u - .5, y = .33 - v
    const r = Math.hypot(x, y)
    if (y >= 0 && r < .246) {
      if (night && Math.hypot(x - .086, y - .074) < .22) return
      const band = Math.floor(r * 40)
      mark(c, palette[Math.min(3, Math.floor(y * 16))], (.36 + .64 * (1 - r / .246)) * (band % 2 ? .68 : 1))
    } else if (y >= 0 && r < .41 && Math.abs(Math.sin(angle(x, -y) * Math.PI * 32)) < .29) {
      mark(c, palette[2], (.41 - r) * 5)
    } else if (y < 0 && y > -.045 && Math.abs(x) < .4) {
      mark(c, palette[1], 1 - Math.abs(x) * 2.45)
    }
  })
}

const clock: ArtFn = ({ data }, size) => {
  const hours = (data.hours ?? []) as number[]
  const [start, end] = (data.peakHours ?? [0, 0]) as number[]
  const max = Math.max(1, ...hours)
  return grid(size, reservation('rhythm'), (c, u, v) => {
    const dx = u - .5, dy = v - .6
    const turn = angle(dx, dy)
    c.hour = Math.floor(turn * 24)
    c.day = Math.floor(turn * 365)
    c.sparkMonth = month(c.day)
    const strength = hours[c.hour] / max
    if (Math.hypot(dx, dy) < .23 * strength) {
      const peak = (c.hour - start + 24) % 24 < (end - start + 24) % 24
      mark(c, peak ? 0 : 12, strength, peak ? 1 : .22)
    }
  })
}

function burst(size: number, index: number) {
  return grid(size, reservation('rapidFire'), (c, u, v) => {
    const x = u - .5, y = v - .697
    const r = Math.hypot(x, y)
    const turn = angle(x, y)
    const ink = (index * 3 + Math.floor(u * 6)) % 12
    switch (index) {
      case 0: { // Send
        const stripe = Math.abs(y) * 1.4 + x
        if (Math.abs(y) < .16 && stripe > -.12 && stripe < .375)
          mark(c, ink, 1 - (stripe + .12) % .165 / .165)
        break
      }
      case 1: { // Heart
        const a = x * 5, b = -y * 7
        const heart = (a * a + b * b - 1) ** 3 - a * a * b ** 3
        if (heart < 0) mark(c, ink, .28 + .72 * Math.min(1, -heart * 3))
        else if (r < .41 && Math.abs(y) < .146 && hash(u + '/' + v) % 9 === 0) mark(c, ink, .45)
        break
      }
      case 2: // Starburst
        if (r < .17 && Math.abs(Math.sin(turn * 14 * Math.PI)) < 1.1 - r * 4)
          mark(c, Math.floor(turn * 12), 1 - r * 4)
        break
      case 3: // Conversation
        if (Math.hypot(x * 3.2, y * 7) < 1 || (x < -.12 && x > -.22 && y > .08 && y < -x * .85))
          if (!(Math.abs(y) < .028 && Math.abs(x) < .15 && Math.abs(x - .115 * Math.round(x / .115)) < .028))
            mark(c, ink, 1 - Math.abs(x) * 2.8)
        break
      case 4:
        if (Math.abs(y) < .15 && Math.abs(x) < .34 && Math.cos(x * 54) > -.64 && Math.cos(y * 80) > -.66)
          mark(c, ink, .85 - Math.abs(y) * 3)
        break
      default:
        if (r < .185 && Math.cos(100 * r - turn * Math.PI * 4) > -.3) mark(c, ink, 1 - r * 4)
    }
  })
}

const wave: ArtFn = ({ id, data }, size) => {
  if (id === 'rapidFire') return burst(size, Number(data.index))
  let items = (data.eras ?? data.topics ?? []) as { from?: string; count?: number }[]
  if (!items.length && id === 'explored' && data.sessions) items = [{ count: Number(data.sessions) }]
  const max = Math.max(1, ...items.map(item => item.count ?? 1))
  const bands = items.map((item, i) => ({
    ink: typeof item.from === 'string'
      ? Math.min(11, Math.max(0, Math.trunc(Number(item.from.slice(5, 7)) || 1) - 1))
      : Math.floor(i * 12 / items.length),
    weight: item.count === undefined ? .65 : item.count / max,
  }))
  return grid(size, above, (c, u, v) => {
    const drift = .055 * Math.sin(7 * u) + .025 * Math.sin(15 * u)
    const position = (v - .525 - drift) / .32 * bands.length
    const i = Math.floor(position)
    const band = bands[i]
    if (!band) return
    const edge = Math.abs(position - i - .5)
    if (edge < .22 + .24 * band.weight) mark(c, band.ink, (1 - 2 * edge) * band.weight)
  })
}

export const barCenter = (index: number, columns: number) => .07 + .86 * (index + .5) / columns
export const barInk = (index: number, columns: number) => Math.floor(index * 12 / columns)

const bars: ArtFn = ({ id, data }, size) => {
  const values = (data.bars ?? data.months ?? Array(12).fill(0)) as number[]
  const columns = data.bars ? values.length : 12
  if (!data.bars && !data.months && Array.isArray(data.daily)) {
    const daily = data.daily as number[]
    daily.forEach((value, i) => { values[month(i, daily.length === 366)] += value })
  }
  const max = Math.max(1, ...values)
  return grid(size, above, (c, u, v) => {
    const col = (u - .07) / .86 * columns
    const i = Math.floor(col)
    const height = values[i] / max
    const y = (id === 'growth' ? .71 : .8) - v
    const edge = Math.abs(col - i - .5) / .4
    const depth = y / (height * (id === 'growth' ? .29 : .34))
    if (edge < 1 && depth >= 0 && depth < 1)
      mark(c, barInk(i, columns), (1 - .7 * edge ** 2) * (1 - .8 * depth ** 2))
  })
}

// Lay out project clouds in the lower half of the card.
function slots(count: number) {
  if (!count) return []
  const cols = Math.min(count, Math.ceil(Math.sqrt(count)))
  const rows = Math.ceil(count / cols)
  const w = .88 / cols, h = .46 / rows
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols)
    const across = Math.min(cols, count - row * cols)
    return {
      x: .5 + (i % cols + .5 - across / 2) * w,
      y: .45 + (row + .5) * h,
      r: Math.min(w, h) * .45,
    }
  })
}

export function medalSlots(count: number) {
  if (!count) return []
  const cols = Math.min(count, 4, Math.ceil(Math.sqrt(count * 1.6)))
  const rows = Math.ceil(count / cols)
  // Centre dense rows between glyph baselines so both arcs clear the
  // centre symbol and the adjacent names, even with all eleven badges.
  const w = Math.min(.86 / cols, .34)
  const { start, spacing, r, labelOffset } = rows === 3
    ? { start: 12, spacing: 9, r: .076, labelOffset: 4.5 / 42 }
    : rows === 2
      ? { start: 15.5, spacing: 13, r: Math.min(w * .46, .113), labelOffset: 6.5 / 42 }
      : { start: 22, spacing: 0, r: w * .46, labelOffset: w * .46 + .06 }
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols)
    const across = Math.min(cols, count - row * cols)
    return {
      x: .5 + (i % cols + .5 - across / 2) * w,
      y: (start + row * spacing) / 42, r, labelOffset, labelWidth: w * 1080 - 12,
    }
  })
}

const medals: ArtFn = ({ data }, size) => {
  const rings = medalSlots(Array.isArray(data.badges) ? data.badges.length : 0)
  return grid(size, reservation('badges'), (c, u, v) => {
    rings.forEach(({ x, y, r }, i) => {
      const edge = Math.abs(Math.hypot(u - x, v - y) / r - .82)
      if (edge < .2) {
        if (rings.length > 8) c.y = (y + (v - y) * .87) * size
        mark(c, i % 12, 1 - edge / .24)
      }
    })
  })
}

function hash(label: string) {
  let n = 2166136261
  for (let i = 0; i < label.length; i++) n = Math.imul(n ^ label.charCodeAt(i), 16777619)
  return n >>> 0
}

const constellation: ArtFn = ({ data, mode }, size) => {
  const projects = mode === 'reveal' ? data.projects as { label: string }[] | undefined : undefined
  const count = projects?.length ?? Number(data.projectCount ?? 0)
  const clouds = slots(Math.min(count, 72 * 18)).map(({ x, y, r }, i) => {
    const key = hash(projects?.[i].label ?? String(i))
    const offset = projects ? .12 * r * Math.cos(key % 360 * Math.PI / 180) : 0
    return { x: x + offset, y, r, key }
  })
  const result = grid(size, reservation('built'), (c, u, v) => {
    for (const cloud of clouds) {
      const d = Math.hypot(u - cloud.x, v - cloud.y) / cloud.r
      if (d >= .76) continue
      // Fixed spatial hash gives the cluster its sparse outer edge.
      const fleck = hash(`${cloud.key}/${u}/${v}`) / 2 ** 32
      if (fleck > d) mark(c, cloud.key % 12, 1 - d)
    }
  })
  if (projects) {
    result.labels = clouds.flatMap(({ x, y, r }, i) => projects[i]?.label ? [{
      text: projects[i].label, x: x * size, y: (y + .85 * r) * size, maxWidth: 1.6 * r * size,
    }] : [])
  }
  return result
}

export const arts = { fingerprint, clock, wave, bars, medals, constellation, board }
