import { chatgptEvents } from '../core/sources/chatgpt.js'
import type { SourceOpts } from '../core/sources/claude-code.js'
import { claudeWebEvents } from '../core/sources/claude-web.js'
import { openExport, type WebKind } from '../core/sources/zip.js'
import type { Coverage } from '../core/types.js'
import { exportInput } from './export-input.js'

export async function* importEvents(
  files: string[], options: (source: WebKind) => SourceOpts,
) {
  const seen = new Set<string>()
  const ranges = new Map<WebKind, Coverage>()
  for (const file of files) {
    const { kind, conversations } = await openExport(exportInput(file))
    const events = kind === 'claude-web' ? claudeWebEvents : chatgptEvents
    const opts = options(kind)
    const sessions = new Set<string>()
    let prompts = 0
    let dates = 'no in-year messages'
    function onCoverage({ from, to }: Coverage) {
      dates = from + ' to ' + to
      const previous = ranges.get(kind)
      const coverage = {
        from: previous && previous.from < from ? previous.from : from,
        to: previous && previous.to > to ? previous.to : to,
      }
      ranges.set(kind, coverage)
      opts.onCoverage(coverage)
    }
    for await (const event of events(conversations, { ...opts, onCoverage })) {
      if (seen.has(event.messageKey)) continue
      seen.add(event.messageKey)
      sessions.add(event.sessionKey)
      if (event.kind === 'prompt') prompts++
      yield event
    }
    const count = sessions.size
    console.error(`${kind}: ${count} conversation${count === 1 ? '' : 's'}, ${prompts} prompt${prompts === 1 ? '' : 's'}, ${dates}`)
  }
}
