import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'

export function exportInput(file: string | Blob): ReadableStream<Uint8Array> {
  if (typeof file !== 'string') return file.stream()
  const input = createReadStream(file)
  // Node's default web adapter counts chunks against a byte high-water mark.
  return Readable.toWeb(input, { strategy: { highWaterMark: 1 } }) as ReadableStream<Uint8Array>
}
