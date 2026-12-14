import { expect, test } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32 as zlibCrc32 } from 'node:zlib'
import { unzipSync } from 'fflate'
import { crc32, storeZip } from '../../src/viewer/store-zip.js'

const files = {
  'yearwoven-2026-cover.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3]),
  'yearwoven-2026-rapidFire-2-reveal.png': new Uint8Array(70_000).map((_, i) => i * 31),
  'yearwoven-2026-ünïcode.png': new Uint8Array(),
}

test('crc32 matches zlib', () => {
  expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  for (const data of Object.values(files)) expect(crc32(data)).toBe(zlibCrc32(data))
})

test('an independent unzipper reads back every stored file', () => {
  const unpacked = unzipSync(storeZip(files))
  expect(Object.keys(unpacked)).toEqual(Object.keys(files))
  for (const [name, data] of Object.entries(files)) expect(unpacked[name]).toEqual(data)
})

test('the archive is stored, dated 1980-01-01 and byte-stable', () => {
  const zip = storeZip(files)
  expect(storeZip(files)).toEqual(zip)
  const view = new DataView(zip.buffer)
  expect(view.getUint32(0, true)).toBe(0x04034b50)
  expect(view.getUint16(8, true)).toBe(0) // stored
  expect(view.getUint16(10, true)).toBe(0) // 00:00
  expect(view.getUint16(12, true)).toBe(0x21) // 1980-01-01
  const total = Object.entries(files).reduce((sum, [name, data]) =>
    sum + 76 + 2 * new TextEncoder().encode(name).length + data.length, 22)
  expect(zip.length).toBe(total)
})

test('Info-ZIP accepts the archive', () => {
  const probe = spawnSync('unzip', ['-v'])
  if (probe.error) return
  const dir = mkdtempSync(join(tmpdir(), 'yearwoven-zip-'))
  try {
    writeFileSync(join(dir, 'out.zip'), storeZip(files))
    const result = spawnSync('unzip', ['-q', 'out.zip', '-d', 'x'], { cwd: dir, encoding: 'utf8' })
    expect(result.status, result.stderr + result.stdout).toBe(0)
    for (const [name, data] of Object.entries(files)) expect(new Uint8Array(readFileSync(join(dir, 'x', name)))).toEqual(data)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('an empty selection gives a valid empty archive', () => {
  const zip = storeZip({})
  expect(zip.length).toBe(22)
  expect(unzipSync(zip)).toEqual({})
})
