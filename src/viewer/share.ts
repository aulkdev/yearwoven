import type { ViewOptions } from '../core/viewmodel.js'
import { exportScene } from './export.js'
import { renderSquare, type Card } from './story.js'
import { exportAll, pngName } from './zip.js'

function save(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(blob)
  link.click()
  // Allow the browser to start reading before releasing the file.
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
}

export async function shareImages(dialog: HTMLDialogElement, year: number, cards: Card[], index: number, options: ViewOptions) {
  const previews = dialog.querySelector<HTMLElement>('#previews')!
  const select = dialog.querySelector<HTMLButtonElement>('#select')!
  const download = dialog.querySelector<HTMLButtonElement>('#download')!
  const status = dialog.querySelector<HTMLElement>('#selection')!
  const boxes: HTMLInputElement[] = []
  const selected = () => cards.filter((_, i) => boxes[i].checked)

  function update() {
    const count = selected().length
    select.textContent = count === cards.length ? 'Clear all' : 'Select all'
    download.disabled = !count
    status.textContent = count ? count === 1 ? '1 PNG' : `${count} PNGs · ZIP` : 'Pick a card'
  }

  dialog.querySelector('#mode')!.textContent = options.mode === 'public' ? 'Public' : 'Reveal'
  status.textContent = 'Preparing…'
  select.disabled = download.disabled = true
  // A slow Reveal encode may finish after the picker reopens in Public.
  const controller = new AbortController()
  function close() {
    if (dialog.open) return
    controller.abort()
    previews.replaceChildren()
    previews.onchange = select.onclick = download.onclick = null
    dialog.onclose = null
  }
  const active = () => dialog.open && dialog.onclose === close
  previews.inert = true
  previews.onchange = select.onclick = download.onclick = null
  previews.replaceChildren()
  dialog.onclose = close
  if (!dialog.open) dialog.showModal()

  try {
    await document.fonts.ready
    const square = document.createElement('canvas')
    for (const [i, { scene, vm }] of cards.entries()) {
      // Yield between batches so the dialog can paint and respond to Escape.
      if (i % 4 === 0) await new Promise(requestAnimationFrame)
      if (!active()) return
      renderSquare(scene, vm, square)
      const thumb = document.createElement('canvas')
      thumb.width = thumb.height = 320
      thumb.setAttribute('aria-hidden', 'true')
      thumb.getContext('2d')!.drawImage(square, 0, 0, thumb.width, thumb.height)
      const label = document.createElement('label')
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = i === index
      boxes.push(box)
      const suffix = vm.id === 'rapidFire' ? ' ' + (Number(vm.data.index) + 1) : ''
      label.append(thumb, box, vm.texts.heading + suffix)
      previews.append(label)
    }
  } catch (error) {
    console.error('Could not load previews', error)
    status.textContent = 'Could not load previews. Reopen to retry.'
    return
  }

  boxes[index].parentElement!.scrollIntoView({ block: 'nearest' })
  previews.inert = select.disabled = false
  update()
  previews.onchange = update
  select.onclick = () => {
    const all = selected().length === cards.length
    for (const box of boxes) box.checked = !all
    update()
  }
  download.onclick = async () => {
    const chosen = selected()
    const { vm } = chosen[0]
    download.disabled = select.disabled = true
    previews.inert = true
    status.textContent = 'Preparing…'
    try {
      const single = chosen.length === 1
      const blob = single ? await exportScene(vm.id, vm, options)
        : await exportAll(chosen.map(c => c.vm.id), { year, cards: chosen, options }, controller.signal)
      if (!active()) return
      save(blob, single ? pngName(year, vm) : `yearwoven-${year}.zip`)
      update()
    } catch (error) {
      if (!active()) return
      console.error('Could not save images', error)
      status.textContent = 'Save failed. Retry.'
      download.disabled = false
    } finally {
      if (active()) previews.inert = select.disabled = false
    }
  }
}
