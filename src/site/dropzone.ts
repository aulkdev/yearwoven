/// <reference types="vite/client" />
import Parser from './worker.ts?worker&inline'
import sample from '../../fixtures/yearbook.synthetic.json?raw'
import type { Request, Reply } from './worker.js'
import { parseYearbook, type Yearbook } from '../core/yearbook.js'

export function dropzone(ready: (book: Yearbook, worker?: Worker, standalone?: boolean) => Promise<void>) {
  const zone = document.querySelector<HTMLElement>('#dropzone')!
  const chooser = document.querySelector<HTMLElement>('#chooser')!
  const files = document.querySelector<HTMLInputElement>('#files')!
  const year = document.querySelector<HTMLInputElement>('#year')!
  const reading = document.querySelector<HTMLElement>('#reading')!
  const bar = document.querySelector<HTMLProgressElement>('#bytes')!
  const status = document.querySelector<HTMLElement>('#status')!
  const browse = document.querySelector<HTMLButtonElement>('#browse')!
  const cancel = document.querySelector<HTMLButtonElement>('#cancel')!
  const years = document.querySelector<HTMLElement>('#years')!
  const demo = document.querySelector<HTMLButtonElement>('#demo')!
  const failure = 'Could not open your story. Try again in an up-to-date desktop browser.'
  let opening = false
  let current: Worker | undefined

  function stop(message = '') {
    current?.terminate()
    current = undefined
    demo.disabled = false
    chooser.hidden = false
    reading.hidden = true
    status.textContent = message
    browse.focus()
  }

  function open(book: Yearbook, worker?: Worker, standalone?: boolean) {
    if (opening) return
    opening = true
    cancel.disabled = demo.disabled = true
    years.replaceChildren()
    ready(book, worker, standalone).catch(error => {
      console.error(error instanceof Error ? error.name : 'Error')
      opening = cancel.disabled = false
      stop(failure)
    })
  }
  demo.onclick = () => open(parseYearbook(JSON.parse(sample)))

  function begin(selection: File[]) {
    if (opening || current || !selection.length || !year.reportValidity()) return
    years.replaceChildren()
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
    demo.disabled = true
    try {
      const worker = new Parser()
      current = worker
      worker.onerror = event => {
        event.preventDefault()
        console.error('WorkerError')
        if (current === worker) stop(failure)
      }
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (worker !== current) return
        if (data.type === 'error') {
          console.error(data.name)
          stop(data.message)
          for (const y of data.years ?? []) {
            const button = document.createElement('button')
            button.textContent = String(y)
            button.onclick = () => {
              year.value = String(y)
              begin(selection)
            }
            years.append(button)
          }
        }
        if (data.type === 'progress') {
          bar.max = data.total
          bar.value = data.bytes
        }
        if (data.type === 'ready') {
          if (data.standalone) worker.terminate()
          open(data.book, data.standalone ? undefined : worker, data.standalone)
        }
      }
      worker.postMessage({ type: 'read', files: selection, year: year.valueAsNumber || undefined } satisfies Request)
    } catch (error) {
      console.error(error instanceof Error ? error.name : 'Error')
      stop(failure)
    }
  }

  cancel.onclick = () => stop()
  browse.onclick = () => files.click()
  files.onchange = () => {
    begin(Array.from(files.files ?? []))
    files.value = ''
  }
  window.ondragover = event => {
    event.preventDefault()
    if (!current && !opening) zone.classList.add('over')
  }
  window.ondragleave = event => {
    if (!event.relatedTarget) zone.classList.remove('over')
  }
  window.ondrop = event => {
    event.preventDefault()
    zone.classList.remove('over')
    begin(Array.from(event.dataTransfer?.files ?? []))
  }
}
