import { skyPainter } from './woven/sky.js'
import { copy, number, personaParts } from '../core/copy.js'
import type { Group, Rank, SceneVM } from '../core/viewmodel.js'
import { viewport, type Label, type Plan, type View } from './layout.js'
import type { Era } from './scenes/eras.js'
import { field, mark, squareGrid, type Cell, type Rect } from './woven/grid.js'

type Paint = (cell: Cell) => void
interface Board {
  labels: Label[]
  frames: NonNullable<Plan['frames']>
  paint: Paint[]
  area: Rect
}

function timeline(vm: SceneVM, view: View, { labels, paint, area }: Board) {
  const eras = vm.data.eras as Era[]
  const { w, bottom, tall } = view
  const peak = Math.max(.001, ...eras.map(e => e.rate))
  const left = 80, span = w - 160
  const top = area.y + area.h + 30
  const step = (bottom - top - 136) / eras.length
  const size = tall ? 38 : 28
  for (const [i, era] of eras.entries()) {
    const x = left + span * era.start
    const width = Math.max(12, span * (era.end - era.start))
    const y = top + step * i
    const ink = Math.min(11, Math.floor(12 * era.start))
    const strength = era.rate / peak
    const depth = Math.max(16, Math.min(115, step - size * 1.32 - 86) * strength)
    const bandTop = y + size * 1.1 + 8
    labels.push(
      { text: era.label, size: size * 1.32, x: left, y: y + size / 2, align: 'left', bold: true, width: span - size * 14 },
      { text: era.range, size, x: w - left, y: y + size / 2, align: 'right', ink },
      { text: number(era.rate) + ' prompts/day', size: size - 4, width: size * 8.3, x: w - left - size * 5.3, y: y + size / 2, align: 'right' },
    )
    paint.push(c => {
      const d = (c.y - bandTop) / (depth + 36) - .5
      if (c.x >= x && c.x < x + width && Math.abs(d) <= .5)
        mark(c, ink, (.2 + .8 * strength) * (1 - 2 * d * d), c.y < bandTop + 36 ? .14 : 1)
    })
  }
  for (const [ink, text] of [...'JFMAMJJASOND'].entries())
    labels.push({ text, ink, size, x: left + (ink + .5) * span / 12, y: bottom - 20 })
  const months = vm.data.months as number[]
  const max = Math.max(1, ...months)
  paint.push(c => {
    const u = (c.x - left) * 12 / span
    const month = Math.floor(u)
    const strength = months[month] / max
    const height = bottom - 78 - c.y
    if (strength && u - month < .93 && height >= 0 && height < 64 * strength)
      mark(c, month, strength * (1 - height / 92))
  })
}

export function groups(vm: SceneVM): Group[] {
  return vm.data.groups as Group[] ?? [{ label: '', rows: vm.data.rows as Rank[] }]
}

export function score(row: Rank, id: SceneVM['id']) {
  if (id === 'topTopics') return copy.sessions(row.value)
  if (id !== 'topProjects') return number(row.value)
  const days = number(row.value) + (row.value === 1 ? ' day' : ' days')
  return row.commits ? days + ' · ' + copy.commits(row.commits) : days
}

function topicHero(rows: Rank[], view: View, { area, labels, paint }: Board) {
  const x = view.w / 2
  const top = area.y + area.h
  const height = view.bottom - top
  const radius = Math.min(height * .18, 175)
  const cy = top + height * .23
  paint.push(c => {
    const d = Math.hypot(c.x - x, c.y - cy) / radius
    if (d < 1) mark(c, 2, d > .76 ? d : 1 - d)
  })
  const width = view.w - 160
  labels.push(
    { text: rows[0].label, size: Math.min(height * .24, 200), x, y: top + height * .57, bold: true, width },
    { text: score(rows[0], 'topTopics'), size: view.tall ? 58 : 40, ink: 2, x, y: top + height * .75 },
  )
  if (rows[1]) labels.push({ text: '02   ' + rows[1].label + ' · ' + score(rows[1], 'topTopics'),
    size: view.tall ? 46 : 32, x, y: top + height * .9, width, delay: 360 })
}

function rankings(vm: SceneVM, view: View, board: Board) {
  const { labels, area, paint } = board
  const { w, bottom, tall } = view
  const list = groups(vm)
  if (vm.id === 'topTopics' && list[0].rows.length < 3)
    return topicHero(list[0].rows, view, board)
  const stack = tall && list.length > 1
  const columns = stack ? 1 : list.length
  const width = (w - 128) / columns
  let top = area.y + area.h + 10
  if (vm.id === 'topModels') {
    const shares = vm.data.shares as Rank[]
    const step = tall ? 112 : 56
    const heading = (text: string) => {
      labels.push({ text, x: 92, y: top + step * .5, size: tall ? 36 : 24, align: 'left' })
      top += step
    }
    if (shares.length) heading('PROMPTS BY SOURCE')
    for (const [i, { label, value }] of shares.entries()) {
      const y = top + step * (i + .5)
      const ink = Math.floor(i * 12 / shares.length)
      labels.push({ text: label, x: 92, y, size: tall ? 60 : 42, width: w * .35, ink, bold: true, align: 'left' })
      paint.push(c => {
        const d = (c.x - w * .48) / ((w * .52 - 90) * value)
        if (d >= 0 && d < 1 && Math.abs(c.y - y) < step * .32) mark(c, ink, 1 - d * .7)
      })
    }
    top += step * shares.length + 12
    heading('MESSAGES BY MODEL FAMILY')
  }
  if (vm.id === 'topProjects') {
    const extra = Number(vm.data.projectCount) - list[0].rows.length
    const commits = Number(vm.data.commits)
    const detail = [vm.texts.projects, commits && copy.commits(commits), extra ? '+' + extra + ' more' : '', vm.texts.activity]
    labels.push({ text: detail.filter(Boolean).join(' · '), size: tall ? 36 : 26, x: w / 2, y: top + 25, width: w - 144 })
    top += 60
  }

  const height = (bottom - top) / (stack ? list.length : 1)
  list.forEach(({ label, rows }, col) => {
    const x = 64 + (stack ? 0 : col * width)
    const start = top + (stack ? height * col : 0)
    const header = label ? (tall ? 78 : 58) : 0
    if (label) labels.push({ text: label.toUpperCase(), x: x + width / 2, y: start + header / 2, size: tall ? 36 : 24 })
    const cap = vm.id === 'topModels' ? (tall ? 390 : 226) : (tall ? 310 : 235)
    const step = Math.min((height - header) / rows.length, cap)
    const inset = vm.id === 'topModels' || label ? 0 : (height - header - step * rows.length) / 2
    rows.forEach((row, i) => {
      const y = start + header + inset + step * (i + .5)
      const delay = i * 360
      const ink = [2, 12, 1, 5, 7][i]
      const inline = columns === 1 && (step < 173 || width > 1100 || vm.id === 'yourTop')
      const compact = columns > 1 || inline && width < 1100
      const baseline = inline ? y : y - step * .30
      const large = columns === 1 && step >= 210 && (rows.length === 1 || tall && vm.id === 'topModels')
      const size = large ? 78 : tall ? 52 : compact ? 35 : 46
      // Leave both labels their 40-unit clearance in stacked rows.
      const radius = inline ? step * .32 : Math.max(20, (step - size - 88) / 2)
      const medal = Math.min(radius, width * .09, tall && !inline ? 84 : 60)
      const origin = x + 24
      const rankWidth = tall ? 64 : 43
      const valueWidth = vm.id === 'topProjects' ? width * (inline ? .275 : .43) : compact ? width * .33 : width * .24
      const nameX = origin + rankWidth + (inline ? 2 * medal + 86 : 0)
      const nameW = inline ? width * (vm.id === 'topProjects' ? .21 : .28) : width - 58 - rankWidth - valueWidth
      labels.push(
        { text: String(i + 1).padStart(2, '0'), x: origin, y: baseline, size: tall ? 34 : 24, delay, align: 'left' },
        { text: row.label, x: nameX, y: baseline, size, bold: true, delay, align: 'left',
          width: nameW },
        { text: score(row, vm.id), x: x + width - 24, y: baseline, size, bold: true, delay, align: 'right', width: valueWidth - 6 },
      )
      const cy = inline ? y : baseline + size * .5 + 40 + medal
      const medalX = origin + medal + (inline ? rankWidth + 40 : 0)
      const bar = inline ? nameX + nameW + 44 : origin + medal * 2 + 20
      const scoreSpace = vm.id === 'topProjects' || vm.id === 'topTopics' ? valueWidth + 40 : 165
      const end = x + width - 24 - (inline ? scoreSpace : 0)
      const length = Math.max(0, end - bar) * row.value / (rows[0].value || 1)
      const barTop = inline ? cy - medal * .64 : baseline + size * .5 + 8
      paint.push(c => {
        const dy = c.y - cy
        const r = Math.hypot(c.x - medalX, dy) / medal
        const d = (c.x - bar) / length
        if (i < 3 && r <= 1) mark(c, ink, r < .5 ? 1 - r : r, i === 1 ? .7 : 1)
        else if (d >= 0 && d < 1 && dy < medal * .64 && c.y > barTop)
          mark(c, (col * 4 + i * 2) % 12, (1 - .6 * d) * (1 - .7 * Math.min(1, Math.abs(dy) / medal)))
        else return
        // The soft leading rows can sit close to the label. Full-strength
        // glyphs still respect the measured 40-unit text reservation.
        if (!inline && c.y < baseline + size * .5 + 40) c.opacity = c.alpha = .14
        c.delay = delay
      })
    })
  })
}

function bento(vm: SceneVM, { w, top, bottom, wide, tall }: View, board: Board) {
  const { labels, frames, paint } = board
  const panels = [...vm.data.panels as string[][]]
  // With nine metrics the wide hero spans the left two columns and
  // the remaining three columns form a complete 3 × 3 grid.
  const cols = wide ? (panels.length === 9 ? 5 : 4) : tall ? 2 : 3
  const heroRows = wide ? cols - 2 : 1
  const heroCols = wide ? 2 : cols
  // The final panel fills the row. Give the extra room to the longer move name.
  if (panels.length % cols && !vm.texts.cost) {
    const move = panels.findIndex(([label]) => label === 'Top move')
    panels.push(...panels.splice(move >= 0 ? move : 3, 1))
  }
  const gap = 16
  const cw = (w - 128 + gap) / cols
  const rows = wide ? 3 : 1 + Math.ceil(panels.length / cols)
  const rh = (bottom - top + gap) / rows
  const hero = { x: 64, y: top, w: heroCols * cw - gap, h: heroRows * rh - gap, delay: 0 }
  frames.push(hero)
  const { persona } = personaParts(vm.texts.title)
  const horizontal = !wide
  const cx = hero.x + hero.w * (horizontal ? .67 : .5)
  const cy = top + hero.h * (horizontal ? .5 : .73)
  const limit = hero.w * (horizontal ? .60 : .90)
  labels.push({ text: vm.texts.year + '  /  YEARWOVEN', x: cx, y: cy - hero.h * (horizontal ? .18 : .12),
    size: tall ? 34 : 24, ink: 2 })
  labels.push({ text: persona, x: cx, y: cy + hero.h * .08, size: Math.min(96, hero.h * .34),
    width: limit, bold: true })
  board.area = { x: cx - limit / 2, y: cy - hero.h * .24, w: limit, h: hero.h * .45 }
  const paintSky = skyPainter(persona, Number(vm.data.sunHour))
  const span = Math.min(hero.w * (horizontal ? .17 : .4), hero.h * (horizontal ? .75 : .46))
  const sunX = hero.x + hero.w * (horizontal ? .18 : .5)
  const horizon = hero.y + hero.h * (horizontal ? .5 : .25) + span / 2
  paint.push(c => {
    paintSky(c, (c.x - sunX) / span, (horizon - c.y) / span)
    if (c.on) c.delay = 0
  })

  const textures = vm.data.textures as Record<string, number[]>
  panels.forEach(([label, text], i) => {
    const skippedRows = wide ? Math.min(heroRows, 1 + Math.floor(i / (cols - heroCols))) : 1
    const slot = i + skippedRows * heroCols
    const x = 64 + slot % cols * cw, y = top + Math.floor(slot / cols) * rh
    const last = i === panels.length - 1
    const width = last ? w - 64 - x : cw - gap
    const h = rh - gap
    const delay = (i + 1) * 80
    frames.push({ x, y, w: width, h, delay })
    const compact = h < 180
    const size = Math.min(h * (compact ? .26 : .31), tall ? 96 : 78)
    const ink = (i * 3 + Math.floor(i / 4) + 2) % 12
    labels.push(
      { text, x: x + 24, y: y + h * (compact ? .59 : .56), size, delay, width: width - 48, bold: true, align: 'left' },
      { text: label, x: x + 24, y: y + h * (compact ? .84 : .82), size: tall ? 36 : 24, delay, ink, align: 'left', width: width - 44 },
    )
    const values = textures[label]
    const count = Math.min(values.length, Math.max(1, Math.floor((width - 40) / 11)))
    const bins = Array<number>(count).fill(0)
    values.forEach((value, j) => { bins[Math.floor(j * count / values.length)] += value })
    const peak = Math.max(1, ...bins)
    // Compress long runs so that even a short streak is visible.
    const run = label === 'Longest streak' ? Math.log1p(peak) / Math.log1p((vm.data.daily as number[]).length)
      : label === 'Badges' ? peak / 12 : peak / (peak + 100)
    // Start at the top edge, away from the text mask. Shallow panels
    // use density to keep every nonzero bin visible in a single row.
    const strip = Math.max(17, Math.min(h * .24, h * .50 - size / 2 - 40))
    paint.push(c => {
      const u = (c.x - x - 20) / (width - 40), v = (c.y - y - 10) / strip
      if (u < 0 || u >= 1 || v < 0 || v > 1) return
      const bin = Math.floor(u * count)
      const strength = bins[bin] / peak
      if (!strength) return
      if (count === 1) {
        if (u > run) return
      } else if (label !== 'Active days' && v > Math.max(17 / strip, strength)) return
      mark(c, label === 'Top month' ? bin : (ink + Math.floor(u * 3)) % 12,
        strength * (1 - .25 * v) * (count === 1 ? 1 - .55 * u : 1))
      c.delay = delay
    })
  })
}

export function boardPlan(vm: SceneVM, view: View): Plan {
  const { w, h, top, bottom } = view
  const area = { x: 80, y: top, w: w - 160, h: Math.min(260, (bottom - top) * .21) }
  const board: Board = { area, frames: [], labels: [], paint: [] }
  if (vm.id === 'summary') bento(vm, view, board)
  else if (vm.id === 'eras') timeline(vm, view, board)
  else if (vm.data.rows || vm.data.groups) rankings(vm, view, board)
  const r = board.area
  const calm = { x: r.x / w, y: r.y / h, w: r.w / w, h: r.h / h }
  const grid = field(w, h, Math.round(w / 10), Math.round(h / 16), calm, c => {
    if (c.x < 72 || c.x > w - 72 || c.y < top + 8 || c.y > bottom - 8) return
    if (c.x >= r.x && c.x <= r.x + r.w && c.y >= r.y && c.y <= r.y + r.h) return
    for (const draw of board.paint) draw(c)
  })
  return { grid, area: r, labels: board.labels, frames: board.frames }
}

export function board(vm: SceneVM, size: number) {
  const grid = boardPlan(vm, viewport(size, size)).grid
  return squareGrid(grid, size)
}
