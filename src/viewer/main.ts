import { MONTHS } from './woven/palette.js'
import { overlapNote } from '../core/merge.js'
import type { ViewMode, ViewOptions } from '../core/viewmodel.js'
import { shareImages } from './share.js'
import { loadFonts } from './fonts.js'
import { buildStory, loadYearbook, renderer } from './story.js'

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

// Replays reuse the canvas, observers and animation loop installed by the first boot.
let started: ReturnType<typeof boot> | undefined
export function start(book: ReturnType<typeof loadYearbook>) {
  return started ??= boot(book).catch(error => {
    started = undefined
    throw error
  })
}

function hasStats({ sessions, prompts, commits, agentRuns, tokens, toolCalls }: { sessions: number, prompts: number, commits: { count: number }, agentRuns: number, tokens: { total: number }, toolCalls: number }) {
  return Boolean(sessions || prompts || commits.count || agentRuns || tokens.total || toolCalls)
}

async function boot(book: ReturnType<typeof loadYearbook>) {
  if (book.kind === 'yearwoven.public') {
    for (const node of document.querySelectorAll('.switch, #chip, #hide, #include, #notice, #filters')) node.remove()
  }
  if (!('stats' in book) || (book.kind === 'yearwoven.public' ? !book.scenes.length : !hasStats(book.stats))) {
    element('status').textContent = 'No activity found for this year.'
    return
  }
  await loadFonts()
  const canvas = document.querySelector<HTMLCanvasElement>('main > canvas')!
  const ctx = canvas.getContext('2d')!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const options: ViewOptions = { mode: 'public', hiddenProjects: [], hiddenTopics: [], showCost: true }
  const notice = element<HTMLDialogElement>('notice')
  if (book.kind === 'yearwoven.yearbook' && !book.meta.sources.some(source => source === 'claude-code' || source === 'codex')) {
    const title = document.createElement('h2')
    title.textContent = 'Show specifics?'
    notice.prepend(title)
    notice.setAttribute('aria-label', title.textContent)
    notice.querySelector('p')!.textContent = 'Reveal shows topic names and details from your chats. Check each image before sharing.'
    notice.querySelector('button')!.textContent = 'Keep public'
    notice.querySelector('[value=continue]')!.textContent = 'Show specifics'
  }
  const filters = element<HTMLDialogElement>('filters')
  const images = element<HTMLDialogElement>('images')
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
  let last = 0
  let draw: ReturnType<typeof renderer>
  let segments: HTMLElement[] = []
  function progress() {
    const tracks = cards.map((_, i) => {
      const track = document.createElement('span')
      track.style.setProperty('--month', MONTHS[i % MONTHS.length])
      track.append(document.createElement('i'))
      return track
    })
    element('progress').replaceChildren(...tracks)
    segments = tracks.map(track => track.firstElementChild as HTMLElement)
  }

  function resize() {
    const pixels = canvas.clientWidth * canvas.clientHeight
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(8_388_608 / pixels))
    const width = Math.max(1, Math.floor(canvas.clientWidth * ratio))
    const height = Math.max(1, Math.floor(canvas.clientHeight * ratio))
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    pointer = null
    draw = renderer(cards[index], canvas.width, motion.matches, canvas.height, Math.min(canvas.clientWidth, canvas.clientHeight))
  }

  function paint(now = performance.now()) {
    const { holdMs } = cards[index].scene
    draw(ctx, elapsed, pointer, now)
    const fraction = motion.matches || next.disabled ? 1 : elapsed / holdMs
    segments[index].style.transform = `scaleX(${fraction})`
  }

  function show(i: number, automatic = false) {
    if (i < 0 || i >= cards.length) return
    const leavingCover = !index && i > 0
    index = i
    const card = cards[i]
    last = performance.now()
    // Stepping while paused should reveal the finished card immediately.
    elapsed = paused ? card.scene.introMs : 0
    resize()
    canvas.dataset.scene = card.vm.id
    const copy = card.scene.copy(card.vm)
    const label = copy.kicker ?? card.vm.texts.heading
    const headline = [copy.headline].flat().join(' · ')
    const subtitle = copy.details?.filter(Boolean).join(' · ') || (card.vm.id === 'badges'
      ? copy.labels?.filter(l => !l.size).map(l => l.text).join(' · ') : '')
    const caption = element('caption')
    caption.setAttribute('aria-live', automatic ? 'off' : 'polite')
    caption.textContent = [label, headline, subtitle, card.vm.coverageNote].filter(Boolean)
      .map(part => part!.replace(/\.$/, '')).join('. ')
    element('estimate').hidden = !card.vm.texts.cost
    element('position').textContent = `${i + 1} / ${cards.length}`
    previous.disabled = !i
    next.disabled = i === cards.length - 1
    if (next.disabled || leavingCover) wake()
    // Reduced motion is manual-only. Replay still returns to the cover.
    if (motion.matches) canvas.setAttribute('aria-description', 'Reduced motion. Use Previous or Next to change cards.')
    else canvas.removeAttribute('aria-description')
    pause.hidden = motion.matches && !next.disabled
    pause.textContent = next.disabled ? 'Replay' : paused ? 'Play' : 'Pause'
    segments.forEach((bar, j) => { bar.style.transform = j < i ? 'scaleX(1)' : 'scaleX(0)' })
    paint()
  }

  const modalOpen = () => document.querySelector('dialog[open]') !== null
  function tick(now: number) {
    const active = !motion.matches && !document.hidden && !modalOpen()
    if (active && !paused && pressedAt === undefined && (!next.disabled || elapsed < cards[index].scene.introMs)) {
      elapsed += Math.max(0, now - last)
      if (!next.disabled && elapsed >= cards[index].scene.holdMs) show(index + 1, true)
      else paint(now)
    } else if (active && (pointer || now < coolingUntil)) paint(now)
    last = now
    requestAnimationFrame(tick)
  }

  function toggle() {
    if (next.disabled) {
      show(0)
    } else if (!motion.matches) {
      paused = !paused
      pause.textContent = paused ? 'Play' : 'Pause'
    }
  }

  element('overlap').hidden = !book.meta.overlap
  element('overlap').textContent = overlapNote
  element('share').onclick = () => {
    if (book.kind === 'yearwoven.public') {
      void shareImages(images, book.meta.year, cards, index, options)
      return
    }
    const include = element('include')
    const box = include.querySelector('input')!
    include.hidden = options.mode !== 'reveal'
    box.checked = false
    const current = cards[index].vm
    function preview() {
      const mode = box.checked ? 'reveal' : 'public'
      const settings: ViewOptions = { ...options, mode }
      const story = mode === options.mode ? cards : buildStory(book, settings)
      const selected = story.findIndex(({ vm }) => vm.id === current.id && vm.data.index === current.data.index)
      return shareImages(images, book.meta.year, story, Math.max(0, selected), settings)
    }
    box.onchange = () => {
      if (box.checked && !confirm("These images include project names and specific topics. Share only if you're sure.")) {
        box.checked = false
        return
      }
      void preview()
    }
    void preview()
  }
  previous.onclick = () => show(index - 1)
  next.onclick = () => show(index + 1)
  pause.onclick = toggle
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || modalOpen()) return
    if (event.key === 'Home') show(0)
    else if (event.key === 'End') show(cards.length - 1)
    else if (event.key === 'ArrowLeft') show(index - 1)
    else if (event.key === 'ArrowRight') show(index + 1)
    else if (event.key === ' ' && !document.activeElement?.matches('button,input')) show(index + 1)
    else if (!next.disabled && event.key.toLowerCase() === 'p') toggle()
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
    else if (!next.disabled) toggle()
  }
  canvas.onpointermove = event => {
    if (motion.matches || event.pointerType === 'touch') return
    const scale = 1080 / Math.min(canvas.clientWidth, canvas.clientHeight)
    // The animator uses two design units per CSS pixel at the reference size.
    pointer = { x: event.offsetX * scale, y: event.offsetY * scale, scale: 2 / scale }
  }
  canvas.onpointerleave = () => {
    pointer = null
    coolingUntil = performance.now() + 1800
  }
  const shell = document.querySelector('main')!
  let fade: number
  let interacted = false
  function wake() {
    clearTimeout(fade)
    shell.classList.remove('idle')
    if (next.disabled || motion.matches || (!interacted && index === 0)) return
    fade = window.setTimeout(() => shell.classList.add('idle'), 4000)
  }
  document.addEventListener('pointermove', wake)
  // Keep the controls hit-testable while faded. Touch can synthesize a click
  // on the newly visible button even if pointerdown was cancelled.
  let wakeOnly = false
  document.addEventListener('pointerdown', event => {
    wakeOnly = shell.classList.contains('idle') && event.target instanceof Element &&
      event.target.id !== 'share' && !!event.target.closest('header:not(:has(:focus-visible)), nav:not(:has(:focus-visible))')
    interacted = true
    wake()
  })
  document.addEventListener('click', event => {
    if (!wakeOnly || !event.detail) return
    wakeOnly = false
    event.preventDefault()
    event.stopPropagation()
  }, true)
  document.addEventListener('focusin', wake)
  document.addEventListener('keydown', () => { interacted = true; wake() })
  motion.onchange = () => { wake(); show(index) }
  // Dynamic viewport units can change with mobile browser chrome. Moving
  // between displays can also change the backing resolution independently.
  new ResizeObserver(() => { resize(); paint() }).observe(canvas)
  function watchResolution() {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => {
      resize()
      paint()
      watchResolution()
    }, { once: true })
  }
  watchResolution()
  wake()
  document.onvisibilitychange = () => { last = performance.now() }

  function refresh(mode: ViewMode) {
    if (book.kind === 'yearwoven.public') mode = 'public'
    else {
      for (const id of ['public', 'reveal']) element(id).setAttribute('aria-pressed', String(mode === id))
      if (mode === 'public') element('choices').replaceChildren()
      element('chip').hidden = mode === 'public'
      hide.hidden = mode === 'public' || !(book.stats.projects.length || book.stats.longestSession.project || book.enrichment?.topics.some(t => t.count !== 0))
    }
    options.mode = mode
    const current = cards[index].vm
    cards = buildStory(book, options)
    progress()
    const same = cards.findIndex(({ vm }) => vm.id === current.id && vm.data.index === current.data.index)
    show(same >= 0 ? same : Math.min(index, cards.length - 1))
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

  if (book.kind === 'yearwoven.yearbook') {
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
      if (book.kind !== 'yearwoven.yearbook') return
      element('choices').replaceChildren()
      const projects = book.stats.projects.map(p => p.label)
      if (book.stats.longestSession.project) projects.push(book.stats.longestSession.project)
      choices('Projects', projects, 'hiddenProjects')
      choices('Topics', book.enrichment?.topics.filter(t => t.count !== 0).map(t => t.label) ?? [], 'hiddenTopics')
      filters.showModal()
    }
  }
  if (book.stats.cost) {
    cost.onchange = () => { options.showCost = cost.checked; refresh(options.mode) }
    element('estimate').textContent = `Lower-bound estimate · API prices as of ${book.stats.cost.asOf}`
    cost.parentElement!.hidden = book.kind === 'yearwoven.yearbook' && !book.stats.cost.usd
  }
  element('status').hidden = true
  document.querySelector('main')!.hidden = false
  progress()
  show(0)
  requestAnimationFrame(tick)

  // Replay an enriched copy of this year without installing a second set of listeners.
  return (updated: typeof book) => {
    book = updated
    paused = false
    interacted = false
    index = 0
    options.hiddenTopics = []
    refresh('public')
    wake()
  }
}

function fail(error: unknown, message: string) {
  console.error(error)
  document.querySelector('main')!.hidden = true
  element('status').hidden = false
  element('status').textContent = message
}

if (document.getElementById('yearbook')) {
  try {
    start(loadYearbook()).catch(error => fail(error, 'Could not display this yearbook. Reload the viewer and try again.'))
  } catch (error) {
    fail(error, 'Could not open this yearbook. Check the file and try again.')
  }
}
