import { createReadStream } from 'node:fs'

// Only LF delimits records. Unicode line and paragraph separators are valid JSON string content.
async function* lines(path: string) {
  let pending = ''
  for await (const chunk of createReadStream(path, { encoding: 'utf8' })) {
    let start = 0
    for (let end = chunk.indexOf('\n'); end !== -1; end = chunk.indexOf('\n', start)) {
      yield pending + chunk.slice(start, end)
      pending = ''
      start = end + 1
    }
    pending += chunk.slice(start)
  }
  if (pending) yield pending
}

export async function* readJsonl(path: string, onBad: (lineNo: number) => void): AsyncGenerator<unknown> {
  let lineNo = 0
  for await (const line of lines(path)) {
    lineNo++
    const text = line.endsWith('\r') ? line.slice(0, -1) : line
    if (!text.trim()) continue
    let record: unknown
    try {
      record = JSON.parse(text)
    } catch {
      onBad(lineNo)
      continue
    }
    yield record
  }
}
