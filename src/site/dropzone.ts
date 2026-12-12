import type { Request, Reply } from './worker.js'
import type { Yearbook } from '../core/yearbook.js'

export function dropzone(ready: (worker: Worker, book: Yearbook) => Promise<void>) {
  const zone = document.querySelector<HTMLElement>('#dropzone')!
  const chooser = document.querySelector<HTMLElement>('#chooser')!
  const files = document.querySelector<HTMLInputElement>('#files')!
  const year = document.querySelector<HTMLInputElement>('#year')!
  const reading = document.querySelector<HTMLElement>('#reading')!
  const bar = document.querySelector<HTMLProgressElement>('#bytes')!
  const status = document.querySelector<HTMLElement>('#status')!
  const browse = document.querySelector<HTMLButtonElement>('#browse')!
  const cancel = document.querySelector<HTMLButtonElement>('#cancel')!
  year.value = String(new Date().getFullYear())
  let current: Worker | undefined

  function stop(message = '') {
    current?.terminate()
    current = undefined
    chooser.hidden = false
    reading.hidden = true
    status.textContent = message
    browse.focus()
  }

  function begin(selection: File[]) {
    if (current || !selection.length || !year.reportValidity()) return
    if (selection.some(file => file.size > 2 * 1024 ** 3))
      return stop('This file is too large. Choose a file up to 2 GB.')
    if (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) &&
      selection.reduce((sum, file) => sum + file.size, 0) > 100 * 1024 ** 2)
      return stop('Use a desktop browser for large exports.')
    status.textContent = ''
    chooser.hidden = true
    reading.hidden = false
    bar.value = 0
    cancel.focus()
    const failure = 'Could not open your story. Try again in an up-to-date desktop browser.'
    try {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      current = worker
      worker.onerror = () => { if (current === worker) stop(failure) }
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (worker !== current) return
        if (data.type === 'error') stop(data.message)
        if (data.type === 'progress') {
          bar.max = data.total
          bar.value = data.bytes
        }
        if (data.type === 'ready') {
          cancel.disabled = true
          ready(worker, data.book).catch(() => {
            cancel.disabled = false
            stop(failure)
          })
        }
      }
      worker.postMessage({ type: 'read', files: selection, year: year.valueAsNumber } satisfies Request)
    } catch {
      stop(failure)
    }
  }

  cancel.onclick = () => stop()
  browse.onclick = () => files.click()
  files.onchange = () => {
    begin(Array.from(files.files ?? []))
    files.value = ''
  }
  zone.ondragover = event => {
    event.preventDefault()
    zone.classList.add('over')
  }
  zone.ondragleave = () => zone.classList.remove('over')
  zone.ondrop = event => {
    event.preventDefault()
    zone.classList.remove('over')
    begin(Array.from(event.dataTransfer?.files ?? []))
  }
}
