import type { SceneId, SceneVM, ViewOptions } from '../core/viewmodel.js'
import { renderSquare, scenes } from './story.js'

const keep = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND'])

// Canvas supplies a valid PNG. Preserve each retained chunk's length and CRC.
export async function stripMetadata(png: Blob): Promise<Blob> {
  const bytes = new Uint8Array(await png.arrayBuffer())
  const view = new DataView(bytes.buffer)
  const parts = [bytes.subarray(0, 8)]
  for (let start = 8; start < bytes.length;) {
    const end = start + 12 + view.getUint32(start)
    const type = String.fromCharCode(...bytes.subarray(start + 4, start + 8))
    if (keep.has(type)) parts.push(bytes.subarray(start, end))
    start = end
  }
  return new Blob(parts, { type: 'image/png' })
}

export async function exportScene(scene: SceneId, vm: SceneVM, o: ViewOptions): Promise<Blob> {
  if (vm.id !== scene || vm.mode !== o.mode) throw new Error('Card does not match the selected view')
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  renderSquare(scenes[scene], vm, canvas)
  const png = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png')
  })
  return stripMetadata(png)
}
