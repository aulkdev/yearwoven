import { expect, test } from 'vitest'
import { crc32 } from 'node:zlib'
import { stripMetadata } from '../../src/viewer/export.js'

test('strips a tEXt chunk while preserving the original PNG bytes', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
  const text = Buffer.from('tEXtAuthor\0private')
  const chunk = Buffer.alloc(text.length + 8)
  chunk.writeUInt32BE(text.length - 4)
  text.copy(chunk, 4)
  chunk.writeUInt32BE(crc32(text), text.length + 4)
  const input = new Blob([png.subarray(0, 33), chunk, png.subarray(33)])
  const result = await stripMetadata(input)
  expect(result.type).toBe('image/png')
  expect(Buffer.from(await result.arrayBuffer())).toEqual(png)
})
