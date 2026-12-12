import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'

export async function* readJsonl(path: string, onBad: (lineNo: number) => void): AsyncGenerator<unknown> {
  const input = createReadStream(path)
  const lines = createInterface({ input, crlfDelay: Infinity })
  try {
    let lineNo = 0
    for await (const line of lines) {
      lineNo++
      if (!line.trim()) continue
      let record: unknown
      try {
        record = JSON.parse(line)
      } catch {
        onBad(lineNo)
        continue
      }
      yield record
    }
  } finally {
    lines.close()
    input.destroy()
  }
}
