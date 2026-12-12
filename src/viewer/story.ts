import type { Bounds } from './canvas.js'
import type { Copy } from './type.js'
import { buildViewModel, type SceneId, type SceneVM, type ViewOptions } from '../core/viewmodel.js'
import type { Yearbook } from '../core/yearbook.js'
import { WovenAnimator, type Intro } from './woven/animator.js'
import { arts } from './woven/arts.js'
import { cover } from './scenes/cover.js'
import { showingUp } from './scenes/showingUp.js'
import { rhythm } from './scenes/rhythm.js'
import { eras } from './scenes/eras.js'
import { built } from './scenes/built.js'
import { explored } from './scenes/explored.js'
import { bigOne } from './scenes/bigOne.js'
import { rapidFire } from './scenes/rapidFire.js'
import { crew } from './scenes/crew.js'
import { fuel } from './scenes/fuel.js'
import { growth } from './scenes/growth.js'
import { badges } from './scenes/badges.js'
import { title } from './scenes/title.js'
import { summary } from './scenes/summary.js'

export interface Scene {
  id: SceneId
  art: keyof typeof arts
  intro: Intro
  holdMs: number
  copy(vm: SceneVM): Copy
  draw(ctx: CanvasRenderingContext2D, vm: SceneVM, t: number, size: number, art?: (zones: Bounds[]) => void): void
}

export const scenes: Record<SceneId, Scene> = {
  cover, showingUp, rhythm, eras, built, explored, bigOne, rapidFire, crew, fuel, growth, badges, title, summary,
}
export interface Card { scene: Scene; vm: SceneVM }

export function loadYearbook(): Yearbook {
  const book: unknown = JSON.parse(document.getElementById('yearbook')?.textContent ?? '')
  if (!book || typeof book !== 'object' || !('kind' in book) || book.kind !== 'yearwoven.yearbook' ||
    !('schemaVersion' in book) || book.schemaVersion !== 1 || !('stats' in book) || !('meta' in book))
    throw new Error('Unsupported yearbook')
  return book as Yearbook
}

export function buildStory(book: Yearbook, options: ViewOptions): Card[] {
  return buildViewModel(book, options).flatMap((vm): Card[] => {
    const scene = scenes[vm.id]
    const { data } = vm
    switch (vm.id) {
      case 'rapidFire':
        return (data.lines as string[]).map((line, index) => ({
          scene: { ...scene, holdMs: [1600, 1300, 1100][index] ?? 1000 },
          vm: { ...vm, data: { ...data, index }, texts: { ...vm.texts, line, kicker: (data.kickers as string[])[index] } },
        }))
      case 'title':
        data.sunHour = book.stats.peakHours[0]
        break
      case 'bigOne': {
        const { date } = data.biggestDay as { date: string }
        data.highlight = Math.min(364, (Date.parse(date) - Date.UTC(book.meta.year, 0, 1)) / 86400000)
        break
      }
      case 'fuel': {
        // No daily token series in a yearbook. Weight the four quarters
        // by actual input, output, cache read and cache write volume.
        const { input, output, cacheRead, cacheWrite } = book.stats.tokens
        const parts = [input, output, cacheRead, cacheWrite]
        data.daily = Array.from({ length: 365 }, (_, i) => parts[Math.floor(i * 4 / 365)])
        break
      }
      case 'crew': {
        const sources = data.sources as { prompts: number }[]
        const active = sources.filter(s => s.prompts)
        data.sources = active.length ? active : sources
        data.bars = active.map(s => s.prompts)
        break
      }
      case 'growth':
        data.bars = ['sessionMinutes', 'autonomy', 'interruptsPerSession'].flatMap(key => {
          const { early, late } = data[key] as { early: number; late: number }
          const peak = Math.max(early, late) || 1
          return [early / peak, late / peak, 0]
        }).slice(0, -1)
        break
    }
    return [{ scene, vm }]
  })
}

export function renderer({ scene, vm }: Card, size: number, reducedMotion: boolean) {
  const grid = arts[scene.art](vm, size)
  // Project names are paired with their facts inside the text reservation.
  grid.labels = undefined
  const still = reducedMotion || scene.intro === 'settled'
  const animator = new WovenAnimator(grid, scene.intro, { reducedMotion, seed: 7919 })
  return (ctx: CanvasRenderingContext2D, ms: number, pointer: { x: number; y: number; scale?: number } | null, hoverMs = ms) => {
    // The short burst needs time to read after the noise resolves.
    const burst = scene.id === 'rapidFire'
    animator.frame(burst ? Math.min(2600, ms * 6) : ms, pointer, hoverMs)
    scene.draw(ctx, vm, still ? Infinity : burst ? ms * Math.max(1, 1200 / scene.holdMs) : ms, size, zones => animator.draw(ctx, zones))
  }
}
