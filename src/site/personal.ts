/// <reference types="vite/client" />
import instructions from '../../ENRICHMENT.md?raw'
import { DIGEST_LIMIT, type Digest } from '../core/digest.js'
import { copy as storyCopy } from '../core/copy.js'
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

const core = instructions.split('<!-- core:start -->')[1].split('<!-- core:end -->')[0].trim()
const header = 'Turn my year of AI chats into a story for yearwoven. Use only the digest below. Reply with the JSON alone.'

function editor(digest: Digest, validate: (message: string, invalid: boolean) => void) {
  const list = document.querySelector<HTMLElement>('#digest')!
  const review = document.querySelector<HTMLElement>('#review')!
  const samples = new Set(digest.samples)
  const included = () => [...samples].filter(s => s.text.trim())
  const serialize = () => JSON.stringify({ ...digest, samples: included() })
  function count() {
    const n = included().length
    review.textContent = `Review what gets shared (${n} short excerpt${n === 1 ? '' : 's'})`
    const remaining = DIGEST_LIMIT.web - new TextEncoder().encode(serialize()).length
    const oversized = included().some(s => [...s.text].length > 120)
    const capacity = Math.abs(remaining) + (remaining < 0 ? ' bytes over' : ' bytes left')
    validate(oversized ? 'Shorten marked excerpts to 120 characters. ' + capacity : capacity, oversized || remaining < 0)
  }
  for (const [i, sample] of digest.samples.entries()) {
    const row = document.createElement('div')
    const label = document.createElement('label')
    label.textContent = `${storyCopy.months[sample.month - 1]} · ${sample.source === 'chatgpt' ? 'ChatGPT' : 'Claude'}`
    const text = document.createElement('textarea')
    text.value = sample.text
    text.autocomplete = 'off'
    text.spellcheck = false
    text.setAttribute('aria-label', 'Excerpt ' + (i + 1))
    text.oninput = () => {
      sample.text = text.value
      text.setAttribute('aria-invalid', String([...text.value].length > 120))
      count()
    }
    label.append(text)
    const remove = document.createElement('button')
    remove.textContent = 'Remove'
    remove.onclick = () => {
      samples.delete(sample)
      const next = row.nextElementSibling?.querySelector('button') ?? review
      row.remove()
      count()
      next.focus()
    }
    row.append(label, remove)
    list.append(row)
  }
  count()
  return serialize
}

function success(book: Yearbook) {
  const { eras, title, topics, rapidFire, bigOne, growth } = book.enrichment!
  const parts = [
    title && 'new title', eras.length && `${eras.length} era${eras.length === 1 ? '' : 's'}`,
    topics.some(t => t.count) && 'top topics',
  ].filter(Boolean)
  if (parts.length) return '✓ Your story is personalised: ' + parts.join(', ') + '.'
  if (rapidFire.length || bigOne || growth) return '✓ Your story is personalised with new highlights.'
  return '✓ Reply checked. No new highlights matched your year.'
}

export function personal(worker: Worker, replay: (book: Yearbook) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#personal')!
  let digest: (() => string) | undefined
  const answer = document.querySelector<HTMLTextAreaElement>('#answer')!
  const copy = document.querySelector<HTMLButtonElement>('#copy')!
  const save = document.querySelector<HTMLButtonElement>('#save')!
  const apply = document.querySelector<HTMLButtonElement>('#apply')!
  const feedback = document.querySelector<HTMLElement>('#feedback')!
  const error = dialog.querySelector<HTMLElement>('[role=alert]')!
  const changes = document.querySelector<HTMLElement>('#changes')!
  const send = (request: Request) => worker.postMessage(request)
  const prompt = () => [header, core, 'My digest', digest!()].join('\n\n')
  let pending = false
  let hideChanges: number

  document.querySelector<HTMLButtonElement>('#customize')!.onclick = () => {
    changes.hidden = true
    dialog.showModal()
    if (!digest && !pending) {
      error.textContent = ''
      pending = true
      send({ type: 'digest' })
    }
  }
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(prompt())
      feedback.classList.remove('error')
      feedback.textContent = '✓ Copied. Paste into Claude or ChatGPT.'
    } catch (error) {
      console.error(error instanceof Error ? error.name : 'Error')
      feedback.classList.add('error')
      feedback.textContent = '⚠ Clipboard unavailable. Download the text file instead.'
    }
  }
  answer.oninput = () => {
    error.textContent = ''
    answer.removeAttribute('aria-invalid')
  }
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
  worker.onerror = event => {
    event.preventDefault()
    console.error('WorkerError')
    apply.disabled = true
    apply.textContent = 'Apply'
    error.textContent = 'Your browser stopped processing the export. Start over and try a smaller file.'
  }
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (data.type === 'digest') {
      pending = false
      digest = editor(data.digest, (message, invalid) => {
        feedback.textContent = ''
        const capacity = document.querySelector<HTMLElement>('#capacity')!
        capacity.textContent = message
        capacity.classList.toggle('error', invalid)
        save.disabled = copy.disabled = invalid
      })
      apply.disabled = false
    } else if (data.type === 'error') {
      console.error(data.name)
      if (data.request === 'digest') pending = false
      if (data.request === 'apply') {
        apply.disabled = false
        apply.textContent = 'Apply'
        if (data.invalid) answer.setAttribute('aria-invalid', 'true')
      }
      error.textContent = data.message
      error.scrollIntoView({ block: 'nearest' })
    } else if (data.type === 'applied') {
      apply.disabled = false
      apply.textContent = 'Apply'
      dialog.close()
      replay(data.book)
      const notes = [...new Set(data.dropped.map(describe))]
      if (data.book.enrichment?.topics.some(t => t.count === 0))
        notes.push('We skipped topics with no matching chats.')
      document.querySelector('#details')!.textContent = notes.join(' ')
      changes.textContent = success(data.book)
      if (notes.length) changes.append(' ' + notes[0])
      if (notes.length > 1) changes.append(' Open Make it personal for all changes.')
      changes.hidden = false
      clearTimeout(hideChanges)
      hideChanges = window.setTimeout(() => { changes.hidden = true }, 8000)
    }
  }
}
