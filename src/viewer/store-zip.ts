// A minimal ZIP writer. PNG data is already compressed, so entries are stored
// as-is (method 0). Every entry carries the DOS epoch, 1980-01-01 00:00, so
// the same images always give the same archive.

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

export function crc32(data: Uint8Array) {
  let c = 0xffffffff
  for (const byte of data) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const dosTime = 0
const dosDate = (1 << 5) | 1 // 1980-01-01
const utf8Flag = 0x0800

export function storeZip(files: Record<string, Uint8Array>): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder()
  const entries = Object.entries(files).map(([name, data]) => ({ name: encoder.encode(name), data, crc: crc32(data) }))
  if (entries.length > 0xffff) throw new Error('Too many files for a ZIP archive')
  let localSize = 0, centralSize = 0
  for (const { name, data } of entries) {
    localSize += 30 + name.length + data.length
    centralSize += 46 + name.length
  }
  const total = localSize + centralSize + 22
  if (localSize + centralSize > 0xffffffff) throw new Error('The images are too large for a ZIP archive')
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  let at = 0
  const u16 = (value: number) => { view.setUint16(at, value, true); at += 2 }
  const u32 = (value: number) => { view.setUint32(at, value, true); at += 4 }
  const header = (name: Uint8Array, data: Uint8Array, crc: number) => {
    u16(20) // version needed: 2.0
    u16(utf8Flag)
    u16(0) // stored
    u16(dosTime)
    u16(dosDate)
    u32(crc)
    u32(data.length)
    u32(data.length)
    u16(name.length)
    u16(0) // extra field length
  }
  const offsets: number[] = []
  for (const { name, data, crc } of entries) {
    offsets.push(at)
    u32(0x04034b50)
    header(name, data, crc)
    out.set(name, at); at += name.length
    out.set(data, at); at += data.length
  }
  entries.forEach(({ name, data, crc }, index) => {
    u32(0x02014b50)
    u16(20) // version made by: 2.0, MS-DOS attributes
    header(name, data, crc)
    u16(0) // comment length
    u16(0) // disk number
    u16(0) // internal attributes
    u32(0) // external attributes
    u32(offsets[index])
    out.set(name, at); at += name.length
  })
  u32(0x06054b50)
  u16(0)
  u16(0)
  u16(entries.length)
  u16(entries.length)
  u32(centralSize)
  u32(localSize)
  u16(0) // comment length
  return out
}
