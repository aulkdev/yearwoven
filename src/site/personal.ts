/// <reference types="vite/client" />
import instructions from '../../ENRICHMENT.md?raw'
import type { Drop } from '../core/enrichment.js'
import type { Yearbook } from '../core/yearbook.js'
import type { Request, Reply } from './worker.js'

function describe({ path, reason }: Drop) {
  const field = path.split('.')[0].replace('rapidFire', 'quick facts').replace('bigOne', 'busiest day')
    .replace(/s\[(\d+)\]/, (_, index) => ' ' + (Number(index) + 1))
  const messages: Record<string, string> = {
    'counted locally': 'We counted matching chats here and ignored the suggested count',
    'sensitive category': 'We used “Personal” for a sensitive subject',
    'truncated': 'We shortened the Reveal label',
    'duplicate stat': 'We skipped a repeated fact',
    'stat not available': 'We skipped a fact without matching activity',
    'unknown stat key': 'We skipped an unrecognized statistic',
    'expected array': 'We skipped a missing or incomplete list',
    'expected object': 'We skipped an incomplete entry',
    'expected keyword array': 'We skipped a topic without a list of keywords',
    'expected an ISO date range within the year': 'We skipped a date range outside the year or with invalid dates',
    'expected placeholder for declared stat': 'We skipped a fact that used the wrong statistic',
    'invalid placeholder': 'We skipped a line with an invalid reference to a statistic',
    'digits outside placeholders': 'We skipped a line with numbers we could not verify',
  }
  const action = messages[reason] ?? (/^(project|topic|email|key|url|path|tool)$/.test(reason)
    ? 'We replaced potentially private wording' : 'We skipped an entry — ' + reason)
  return action + ' (' + field + ').'
}

export function personal(worker: Worker, replay: (book: Yearbook) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#personal')!
  const digest = document.querySelector<HTMLTextAreaElement>('#digest')!
  const answer = document.querySelector<HTMLTextAreaElement>('#answer')!
  const copy = document.querySelector<HTMLButtonElement>('#copy')!
  const save = document.querySelector<HTMLButtonElement>('#save')!
  const apply = document.querySelector<HTMLButtonElement>('#apply')!
  const feedback = document.querySelector<HTMLElement>('#feedback')!
  const error = dialog.querySelector<HTMLElement>('[role=alert]')!
  const changes = document.querySelector<HTMLElement>('#changes')!
  const send = (request: Request) => worker.postMessage(request)
  const prompt = () => instructions + '\nFor this browser session, return only the JSON. I will run Apply myself.\n\n' + digest.value
  let pending = false
  let hideChanges: number

  document.querySelector<HTMLButtonElement>('#customize')!.onclick = () => {
    changes.hidden = true
    dialog.showModal()
    if (digest.disabled && !pending) {
      error.textContent = ''
      pending = true
      send({ type: 'digest' })
    }
  }
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(prompt())
      feedback.textContent = 'Copied. Paste into Claude or ChatGPT.'
    } catch {
      feedback.textContent = 'Clipboard unavailable. Download the text file instead.'
    }
  }
  digest.oninput = () => { feedback.textContent = '' }
  save.onclick = () => {
    const link = document.createElement('a')
    link.download = 'yearwoven-prompt.txt'
    link.href = URL.createObjectURL(new Blob([prompt()], { type: 'text/plain;charset=utf-8' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
  }
  apply.onclick = () => {
    error.textContent = ''
    apply.disabled = true
    apply.textContent = 'Counting topics…'
    send({ type: 'apply', answer: answer.value })
  }
  worker.onerror = () => {
    apply.disabled = true
    apply.textContent = 'Apply'
    error.textContent = 'Your browser stopped processing the export. Start over and try a smaller file.'
  }
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    pending = false
    apply.disabled = false
    apply.textContent = 'Apply'
    if (data.type === 'digest') {
      digest.value = data.text
      digest.disabled = save.disabled = copy.disabled = false
    } else if (data.type === 'error') {
      error.textContent = data.message
      error.scrollIntoView({ block: 'nearest' })
    } else if (data.type === 'applied') {
      dialog.close()
      replay(data.book)
      const notes = [...new Set(data.dropped.map(describe))]
      document.querySelector('#details')!.textContent = notes.join(' ')
      changes.textContent = notes[0] ?? ''
      if (notes.length > 1) changes.append(' Open Make it personal for all changes.')
      changes.hidden = !notes.length
      clearTimeout(hideChanges)
      hideChanges = window.setTimeout(() => { changes.hidden = true }, 8000)
    }
  }
}
