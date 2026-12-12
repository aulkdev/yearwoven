import { zipSync } from 'fflate'
import type { SceneId, SceneVM, ViewOptions } from '../core/viewmodel.js'
import { exportScene } from './export.js'
import { loadFonts } from './fonts.js'
import { buildStory, loadYearbook } from './story.js'

export function pngName(year: number, vm: SceneVM) {
  const suffix = vm.id === 'rapidFire' ? '-' + (Number(vm.data.index) + 1) : ''
  return `yearwoven-${year}-${vm.id}${suffix}${vm.mode === 'reveal' ? '-reveal' : ''}.png`
}

function publicStory() {
  const book = loadYearbook()
  const options: ViewOptions = { mode: 'public', hiddenProjects: [], hiddenTopics: [], showCost: true }
  return { year: book.meta.year, cards: buildStory(book, options), options }
}

// The picker can narrow the story to individual facts sharing the rapidFire ID.
export async function exportAll(selected: SceneId[], { year, cards, options } = publicStory(),
  signal?: AbortSignal): Promise<Blob> {
  await loadFonts()
  const files: Record<string, Uint8Array> = {}
  for (const { vm } of cards) {
    if (!selected.includes(vm.id)) continue
    signal?.throwIfAborted()
    const png = await exportScene(vm.id, vm, options)
    files[pngName(year, vm)] = new Uint8Array(await png.arrayBuffer())
  }
  // PNG data is already compressed. Keep ZIP timestamps stable too.
  return new Blob([zipSync(files, { level: 0, mtime: new Date(1980, 0, 1) })], { type: 'application/zip' })
}
