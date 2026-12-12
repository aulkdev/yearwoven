import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'

export function exportInput(file: string): ReadableStream<Uint8Array> {
  const input = createReadStream(file)
  // Node's default web adapter counts chunks against a byte high-water mark.
  return Readable.toWeb(input, { strategy: { highWaterMark: 1 } }) as ReadableStream<Uint8Array>
}
