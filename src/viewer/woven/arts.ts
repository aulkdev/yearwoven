import type { SceneId } from '../../core/viewmodel.js'
import { angle, grid, mark, month, type ArtFn } from './grid.js'

const centre = { x: .32, y: .37, w: .36, h: .26 }
const above = { x: .08, y: .1, w: .84, h: .3 }

// The type layer shares the art's actual reservation, including wider hero layouts.
export function reservation(id: SceneId) {
  switch (id) {
    case 'cover': return centre
    case 'rhythm': return { ...above, h: .17 }
    case 'title': return { x: .08, y: .25, w: .84, h: .46 }
    case 'summary': case 'fuel': return { x: .12, y: .24, w: .76, h: .47 }
    case 'rapidFire': return { ...above, h: .38 }
    default: return above
  }
}

const fingerprint: ArtFn = ({ id, data }, size) => {
  const daily = (data.daily ?? []) as number[]
  const peak = Math.max(1, ...daily)
  const leap = daily.length === 366
  const highlight = data.highlight
  return grid(size, reservation(id), (c, u, v) => {
    const dy = id === 'bigOne' ? v - .65 : v - .5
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
    } else if (r > .23 && r < .26 + activity * .22) mark(c, c.sparkMonth, activity)
  })
}

const clock: ArtFn = ({ id, data }, size) => {
  const hours = (data.hours ?? []) as number[]
  const [start, end] = (data.peakHours ?? [0, 0]) as number[]
  const max = Math.max(1, ...hours)
  const hero = id === 'title'
  return grid(size, reservation(hero ? 'title' : 'rhythm'), (c, u, v) => {
    const dx = u - .5, dy = v - (hero ? .48 : .615)
    const turn = angle(dx, dy)
    c.hour = Math.floor(turn * 24)
    c.day = Math.floor(turn * 365)
    c.sparkMonth = month(c.day)
    const strength = hours[c.hour] / max
    if (hero && strength && Math.hypot(dx, dy) < .3 + .2 * strength) {
      mark(c, Math.floor(c.hour / 2), strength)
    } else if (!hero && Math.hypot(dx, dy) < .31 * strength) {
      const peak = (c.hour - start + 24) % 24 < (end - start + 24) % 24
      mark(c, peak ? 0 : 12, strength, peak ? 1 : .22)
    }
  })
}

const wave: ArtFn = ({ id, data }, size) => {
  let items = (data.eras ?? data.topics ?? data.lines ?? []) as { from?: string; count?: number }[]
  if (!items.length && id === 'explored' && data.sessions) items = [{ count: Number(data.sessions) }]
  const max = Math.max(1, ...items.map(item => item.count ?? 1))
  const bands = items.map((item, i) => ({
    ink: typeof item.from === 'string'
      ? Math.min(11, Math.max(0, Math.trunc(Number(item.from.slice(5, 7)) || 1) - 1))
      : (Math.floor(i * 12 / items.length) + Number(data.index ?? 0) * 3) % 12,
    weight: item.count === undefined ? .65 : item.count / max,
  }))
  const burst = id === 'rapidFire'
  return grid(size, burst ? reservation(id) : above, (c, u, v) => {
    if (burst) u += Number(data.index ?? 0) * .19
    const drift = .055 * Math.sin(7 * u) + .025 * Math.sin(15 * u)
    const position = (v - (burst ? .575 : .525) - drift) / (burst ? .26 : .32) * bands.length
    const i = Math.floor(position)
    const band = bands[i]
    if (!band) return
    const edge = Math.abs(position - i - .5)
    if (edge < .22 + .24 * band.weight) mark(c, band.ink, (1 - 2 * edge) * band.weight)
  })
}

const bars: ArtFn = ({ data }, size) => {
  const values = (data.bars ?? data.months ?? Array(12).fill(0)) as number[]
  const columns = data.bars ? values.length : 12
  if (!data.bars && !data.months && Array.isArray(data.daily)) {
    const daily = data.daily as number[]
    daily.forEach((value, i) => { values[month(i, daily.length === 366)] += value })
  }
  const max = Math.max(1, ...values)
  return grid(size, above, (c, u, v) => {
    const col = u * columns
    const i = Math.floor(col)
    const height = values[i] / max
    const y = .9 - v
    if (Math.abs(col - i - .5) < .4 && y >= 0 && y < height * .46) mark(c, Math.floor(i * 12 / columns), height)
  })
}

// Lay out whole rings and project clouds in the lower half of the card.
function slots(count: number) {
  if (!count) return []
  const cols = Math.min(count, Math.ceil(Math.sqrt(count * 1.8)))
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

const medals: ArtFn = ({ data }, size) => {
  const badges = (data.badges ?? []) as { value: number }[]
  const rings = slots(badges.length)
  return grid(size, above, (c, u, v) => {
    rings.forEach(({ x, y, r }, i) => {
      const edge = Math.abs(Math.hypot(u - x, v - y) / r - .76)
      if (edge < .24) mark(c, i % 12, 1 - edge / .24)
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
    const phase = (key % 360) * Math.PI / 180
    return { x: x + .24 * r * Math.cos(phase), y: y + .24 * r * Math.sin(phase), r, key }
  })
  const result = grid(size, above, (c, u, v) => {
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

export const arts = { fingerprint, clock, wave, bars, medals, constellation }
