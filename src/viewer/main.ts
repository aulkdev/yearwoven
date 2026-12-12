import type { ViewMode, ViewOptions } from '../core/viewmodel.js'
import { loadFonts } from './fonts.js'
import { buildStory, loadYearbook, renderer } from './story.js'

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

async function start(book: ReturnType<typeof loadYearbook>) {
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
  let pointer: { x: number; y: number; scale: number } | null = null
  let coolingUntil = 0
  let cards = buildStory(book, options)
  let index = 0
  let elapsed = 0
  let introOffset = 0
  let last = 0
  let draw: ReturnType<typeof renderer>
  let segments: HTMLElement[] = []
  function progress() {
    const tracks = cards.map(() => {
      const track = document.createElement('span')
      track.append(document.createElement('i'))
      return track
    })
    element('progress').replaceChildren(...tracks)
    segments = tracks.map(track => track.firstElementChild as HTMLElement)
  }

  function paint(now = performance.now()) {
    const { holdMs } = cards[index].scene
    draw(ctx, elapsed + introOffset, pointer, now)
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
    const copy = card.scene.copy(card.vm)
    const label = copy.kicker ?? card.vm.texts.heading
    const headline = [copy.headline].flat().join(' · ')
    const subtitle = copy.details?.filter(Boolean).join(' · ') || (card.vm.id === 'badges'
      ? copy.labels?.filter(l => !l.size).map(l => l.text).join(' · ') : '')
    canvas.setAttribute('aria-label', [label, headline, subtitle, card.vm.coverageNote].filter(Boolean).join('. '))
    element('caption').textContent = [label, subtitle || headline, card.vm.coverageNote].filter(Boolean).join(' · ')
    element('estimate').hidden = !card.vm.texts.cost
    element('position').textContent = `${i + 1} / ${cards.length}`
    previous.disabled = !i
    next.disabled = i === cards.length - 1
    // Reduced motion is manual-only. Replay still returns to the cover.
    if (motion.matches) canvas.setAttribute('aria-description', 'Reduced motion. Use Previous or Next to change cards.')
    else canvas.removeAttribute('aria-description')
    pause.hidden = motion.matches && !next.disabled
    pause.textContent = next.disabled ? 'Replay' : paused ? 'Play' : 'Pause'
    segments.forEach((bar, j) => { bar.style.transform = j < i ? 'scaleX(1)' : 'scaleX(0)' })
    paint()
  }

  function tick(now: number) {
    const active = !motion.matches && !document.hidden && !notice.open && !filters.open
    if (active && !paused && pressedAt === undefined && !next.disabled) {
      elapsed += Math.max(0, now - last)
      if (elapsed >= cards[index].scene.holdMs) show(index + 1)
      else paint(now)
    } else if (active && (pointer || now < coolingUntil)) paint(now)
    last = now
    requestAnimationFrame(tick)
  }

  function toggle() {
    if (next.disabled) {
      paused = false
      show(0)
    } else if (!motion.matches) {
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
    // Chromium retains keyboard focus-visible when clicking an already focused canvas.
    if (canvas.matches(':focus-visible')) canvas.blur()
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
    // Match the prototype's falloff at 540 CSS pixels across display sizes.
    pointer = { x: event.offsetX * scale, y: event.offsetY * scale, scale: 2 / scale }
  }
  canvas.onpointerleave = () => {
    pointer = null
    coolingUntil = performance.now() + 1800
  }
  motion.onchange = () => { pointer = null; show(index) }
  document.onvisibilitychange = () => { last = performance.now() }

  function refresh(mode: ViewMode) {
    options.mode = mode
    for (const id of ['public', 'reveal']) element(id).setAttribute('aria-pressed', String(mode === id))
    if (mode === 'public') element('choices').replaceChildren()
    element('chip').hidden = mode === 'public'
    hide.hidden = mode === 'public' || !(book.stats.projects.length || book.stats.longestSession.project || book.enrichment?.topics.length)
    cards = buildStory(book, options)
    progress()
    show(Math.min(index, cards.length - 1))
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
      checkbox.checked = options[key].includes(name)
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
    refresh('reveal')
  }
  hide.onclick = () => {
    element('choices').replaceChildren()
    const projects = book.stats.projects.map(p => p.label)
    if (book.stats.longestSession.project) projects.push(book.stats.longestSession.project)
    choices('Projects', projects, 'hiddenProjects')
    choices('Topics', book.enrichment?.topics.map(t => t.label) ?? [], 'hiddenTopics')
    filters.showModal()
  }
  cost.onchange = () => { options.showCost = cost.checked; refresh(options.mode) }
  element('estimate').textContent = `Lower-bound estimate · API prices as of ${book.stats.cost.asOf}`
  cost.parentElement!.hidden = !book.stats.cost.usd
  element('status').hidden = true
  document.querySelector('main')!.hidden = false
  progress()
  show(0)
  requestAnimationFrame(tick)
}

function fail(error: unknown, message: string) {
  console.error(error)
  document.querySelector('main')!.hidden = true
  element('status').hidden = false
  element('status').textContent = message
}

try {
  start(loadYearbook()).catch(error => fail(error, 'Could not display this yearbook. Reload the viewer and try again.'))
} catch (error) {
  fail(error, 'Could not open this yearbook. Check the file and try again.')
}
