import type { ViewMode, ViewOptions } from '../core/viewmodel.js'
import { loadFonts } from './fonts.js'
import { buildStory, loadYearbook, renderer } from './story.js'

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

async function start() {
  const book = loadYearbook()
  if (!book.stats.sessions && !book.stats.prompts && !book.stats.commits.count) {
    element('status').textContent = 'No activity found for this year.'
    return
  }
  await loadFonts()
  const canvas = document.querySelector('canvas')!
  const ctx = canvas.getContext('2d')!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const options: ViewOptions = { mode: 'public', hiddenProjects: [], hiddenTopics: [], showCost: true }
  const notice = element<HTMLDialogElement>('notice')
  const filters = element<HTMLDialogElement>('filters')
  const cost = element<HTMLInputElement>('cost')
  const pause = element('pause')
  const hide = element('hide')
  const previous = element<HTMLButtonElement>('previous')
  const next = element<HTMLButtonElement>('next')
  let accepted = false
  let paused = false
  let pressedAt: number | undefined
  let pointer: { x: number; y: number } | null = null
  let cards = buildStory(book, options)
  let index = 0
  let elapsed = 0
  let introOffset = 0
  let last = 0
  let draw: ReturnType<typeof renderer>
  const segments = cards.map(() => {
    const track = document.createElement('span')
    const fill = document.createElement('i')
    track.append(fill)
    element('progress').append(track)
    return fill
  })

  function paint() {
    const { holdMs } = cards[index].scene
    draw(ctx, elapsed + introOffset, pointer)
    const fraction = motion.matches || holdMs === Infinity ? 1 : elapsed / holdMs
    segments[index].style.transform = `scaleX(${fraction})`
  }

  function show(i: number) {
    if (i < 0 || i >= cards.length) return
    index = i
    const card = cards[i]
    elapsed = 0
    last = performance.now()
    // Stepping while paused should reveal the finished card immediately.
    introOffset = paused ? 2600 : 0
    draw = renderer(card, canvas.width, motion.matches)
    canvas.dataset.scene = card.vm.id
    canvas.setAttribute('aria-label', Object.values(card.vm.texts).join('. '))
    element('position').textContent = `${i + 1} / ${cards.length}`
    previous.disabled = !i
    next.disabled = i === cards.length - 1
    pause.textContent = next.disabled ? 'Replay' : paused ? 'Play' : 'Pause'
    segments.forEach((bar, j) => { bar.style.transform = j < i ? 'scaleX(1)' : 'scaleX(0)' })
    paint()
  }

  function tick(now: number) {
    if (!paused && pressedAt === undefined && !document.hidden && !notice.open && !filters.open && !next.disabled) {
      elapsed += Math.max(0, now - last)
      if (elapsed >= cards[index].scene.holdMs) show(index + 1)
      else if (!motion.matches) paint()
    }
    last = now
    requestAnimationFrame(tick)
  }

  function toggle() {
    if (next.disabled) {
      paused = false
      show(0)
    } else {
      paused = !paused
      pause.textContent = paused ? 'Play' : 'Pause'
    }
  }

  previous.onclick = () => show(index - 1)
  next.onclick = () => show(index + 1)
  pause.onclick = toggle
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || filters.open || notice.open) return
    if (event.key === 'ArrowLeft') show(index - 1)
    else if (event.key === 'ArrowRight') show(index + 1)
    else if (event.key === ' ' && !document.activeElement?.matches('button,input')) show(index + 1)
    else if (event.key.toLowerCase() === 'p') toggle()
    else return
    canvas.focus({ preventScroll: true })
    event.preventDefault()
  })
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    pressedAt = performance.now()
  }
  canvas.onlostpointercapture = () => { pressedAt = undefined }
  canvas.onpointerup = event => {
    if (!event.isPrimary || pressedAt === undefined) return
    const duration = performance.now() - pressedAt
    pressedAt = undefined
    if (duration > 350) return
    const x = event.offsetX / canvas.clientWidth
    if (x < 1 / 3) show(index - 1)
    else if (x > 2 / 3) show(index + 1)
    else toggle()
  }
  canvas.onpointermove = event => {
    if (motion.matches || event.pointerType === 'touch') return
    const scale = canvas.width / canvas.clientWidth
    pointer = { x: event.offsetX * scale, y: event.offsetY * scale }
  }
  canvas.onpointerleave = () => { pointer = null }
  motion.onchange = () => { pointer = null; show(index) }
  document.onvisibilitychange = () => { last = performance.now() }

  function refresh(mode: ViewMode) {
    options.mode = mode
    for (const id of ['public', 'reveal']) element(id).setAttribute('aria-pressed', String(mode === id))
    hide.hidden = mode === 'public' || !element('choices').childElementCount
    cards = buildStory(book, options)
    show(index)
  }

  function choices(title: string, names: string[], key: 'hiddenProjects' | 'hiddenTopics') {
    if (!names.length) return
    const group = document.createElement('fieldset')
    const legend = document.createElement('legend')
    legend.textContent = title
    group.append(legend)
    for (const name of new Set(names)) {
      const row = document.createElement('label')
      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.onchange = () => {
        options[key] = checkbox.checked ? [...options[key], name] : options[key].filter(n => n !== name)
        refresh('reveal')
      }
      row.append(checkbox, name)
      group.append(row)
    }
    element('choices').append(group)
  }

  element('public').onclick = () => refresh('public')
  element('reveal').onclick = () => {
    if (accepted) refresh('reveal')
    else {
      notice.returnValue = ''
      notice.showModal()
    }
  }
  notice.onclose = () => {
    if (notice.returnValue !== 'continue') return
    accepted = true
    const projects = book.stats.projects.map(p => p.label)
    if (book.stats.longestSession.project) projects.push(book.stats.longestSession.project)
    choices('Projects', projects, 'hiddenProjects')
    choices('Topics', book.enrichment?.topics.map(t => t.label) ?? [], 'hiddenTopics')
    refresh('reveal')
  }
  hide.onclick = () => filters.showModal()
  cost.onchange = () => { options.showCost = cost.checked; refresh(options.mode) }
  cost.parentElement!.hidden = !book.stats.cost.usd
  element('status').hidden = true
  document.querySelector('main')!.hidden = false
  show(0)
  requestAnimationFrame(tick)
}

start().catch(() => {
  document.querySelector('main')!.hidden = true
  element('status').hidden = false
  element('status').textContent = 'Could not open this yearbook. Check the file and try again.'
})
