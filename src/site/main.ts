import { start } from '../viewer/main.js'
import { loadFonts } from '../viewer/fonts.js'
import { WovenAnimator, INTRO_MS } from '../viewer/woven/animator.js'
import { field, mark } from '../viewer/woven/grid.js'
import { dropzone } from './dropzone.js'
import { personal } from './personal.js'

const landing = document.querySelector<HTMLElement>('#landing')!
const canvas = document.querySelector<HTMLCanvasElement>('#art')!

function weave() {
  const grid = field(canvas.width, canvas.height, 94, 36, { x: 0, y: 0, w: 0, h: 0 }, (cell, u, v) => {
    // Twelve threads cross in a pair of rolling waves, one colour per month.
    for (let month = 0; month < 12; month++) {
      const phase = month / 11
      const center = .5 + .31 * Math.sin(2 * Math.PI * u - 2.8 * phase) + .29 * (phase - .5)
      const d = Math.abs(v - center)
      if (d < .038) mark(cell, month, 1 - d / .038, Math.min(1, u * 10, (1 - u) * 10))
    }
  })
  const ctx = canvas.getContext('2d')!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const animator = new WovenAnimator(grid, 'roll', { seed: 12, reducedMotion: motion.matches })
  const start = performance.now()
  let pointer: { x: number; y: number } | null = null
  let until = start + INTRO_MS
  let frame = 0
  function draw(now: number) {
    frame = 0
    if (landing.hidden) return
    if (motion.matches) animator.settle()
    else animator.frame(Math.min(now - start, INTRO_MS), pointer, now)
    animator.draw(ctx)
    if (!motion.matches && (pointer || now < until)) frame = requestAnimationFrame(draw)
  }
  canvas.onpointermove = event => {
    if (event.pointerType === 'touch' || motion.matches) return
    pointer = { x: event.offsetX * canvas.width / canvas.clientWidth, y: event.offsetY * canvas.height / canvas.clientHeight }
    if (!frame) frame = requestAnimationFrame(draw)
  }
  canvas.onpointerleave = () => {
    pointer = null
    until = performance.now() + 1800
  }
  draw(start)
}

loadFonts().then(weave).catch(error => {
  console.error(error instanceof Error ? error.name : 'Error')
  document.querySelector('#status')!.textContent = 'Could not load the story fonts. Reload to try again.'
})
dropzone(async (book, worker, standalone) => {
  const replay = await start(book)
  if (!replay) throw new Error('Empty story')
  let personalised = false
  if (worker) personal(worker, updated => {
    personalised = true
    replay(updated)
  })
  else {
    document.querySelector<HTMLElement>('#customize')!.hidden = true
    if (!standalone) document.querySelector<HTMLElement>('#sample')!.hidden = false
  }
  landing.hidden = true
  document.querySelector<HTMLElement>('#tools')!.hidden = false
  document.querySelector<HTMLCanvasElement>('main > canvas')!.focus()
  const confirm = document.querySelector<HTMLDialogElement>('#restart')!
  document.querySelector<HTMLButtonElement>('#reset')!.onclick = () => {
    if (!personalised) return reset()
    confirm.returnValue = ''
    confirm.showModal()
  }
  confirm.onclose = () => { if (confirm.returnValue === 'reset') reset() }
  function reset() {
    worker?.terminate()
    for (const field of document.querySelectorAll('textarea')) field.value = ''
    // Discard the viewer, its canvases and all closures holding the previous book.
    location.reload()
  }
})
