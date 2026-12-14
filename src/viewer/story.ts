import { viewport, type View } from './layout.js'
import { yourTop } from './scenes/yourTop.js'
import { topMoves } from './scenes/topMoves.js'
import { topModels } from './scenes/topModels.js'
import { topProjects } from './scenes/topProjects.js'
import { topTopics } from './scenes/topTopics.js'
import type { Bounds } from './canvas.js'
import { prepare, type Copy } from './type.js'
import { buildViewModel, type PublicPayload, type SceneId, type SceneVM, type ViewOptions } from '../core/viewmodel.js'
import { parseYearbook, type Yearbook } from '../core/yearbook.js'
import { INTRO_MS, WovenAnimator, type Intro } from './woven/animator.js'
import type { arts } from './woven/arts.js'
import { cover } from './scenes/cover.js'
import { showingUp } from './scenes/showingUp.js'
import { rhythm } from './scenes/rhythm.js'
import { eras } from './scenes/eras.js'
import { built } from './scenes/built.js'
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
  introMs: number
  holdMs: number
  copy(vm: SceneVM): Copy
  draw(ctx: CanvasRenderingContext2D, vm: SceneVM, t: number, size: number,
    art?: (zones: Bounds[]) => void, prepared?: ReturnType<typeof prepare>): void
}

export const scenes: Record<SceneId, Scene> = {
  yourTop, topModels, topMoves, topProjects, topTopics,
  cover, showingUp, rhythm, eras, built, bigOne, rapidFire, crew, fuel, growth, badges, title, summary,
}
export interface Card { scene: Scene; vm: SceneVM }

type Story = Yearbook | PublicPayload

function isPublicPayload(value: unknown): value is PublicPayload {
  if (!value || typeof value !== 'object' || !('kind' in value) || value.kind !== 'yearwoven.public'
    || !('scenes' in value) || !Array.isArray(value.scenes) || !('meta' in value)) return false
  const alternate = 'withoutCost' in value ? value.withoutCost : []
  return (!value.scenes.length || 'stats' in value) && Array.isArray(alternate)
    && [...value.scenes, ...alternate].every(vm => vm.mode === 'public' && vm.id !== 'topProjects')
}

export function loadYearbook(): Story {
  const book: unknown = JSON.parse(document.getElementById('yearbook')?.textContent ?? '')
  return isPublicPayload(book) ? book : parseYearbook(book)
}

export function buildStory(book: Story, options: ViewOptions): Card[] {
  if (!('stats' in book)) return []
  const models = book.kind === 'yearwoven.public'
    ? book.scenes.map(vm => options.showCost ? vm : book.withoutCost?.find(other => other.id === vm.id) ?? vm)
    : buildViewModel(book, options)
  const ids = new Set(models.map(vm => vm.id))
  return models.flatMap((vm): Card[] => {
    // Fold the source split and project totals into their
    // ranking cards when measured rows are available.
    if (vm.id === 'crew' && ids.has('topModels') ||
        vm.id === 'built' && ids.has('topProjects')) return []
    const scene = scenes[vm.id]
    // The hosted scenes are reused on cost changes. Keep playback data separate.
    vm = { ...vm, data: { ...vm.data } }
    const { data } = vm
    switch (vm.id) {
      case 'rapidFire':
        return (data.lines as string[]).map((line, index) => ({
          scene,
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

export function planCard({ scene, vm }: Card, view: View) {
  return prepare(scene, vm, view)
}

export function renderer(card: Card, width: number, reducedMotion: boolean, height = width, cssShort?: number) {
  const { scene, vm } = card
  const view = viewport(width, height, cssShort, vm.mode === 'reveal')
  const plan = planCard(card, view)
  const animator = new WovenAnimator(plan.grid, scene.intro, { reducedMotion, seed: 7919 })
  return (ctx: CanvasRenderingContext2D, ms: number, pointer: { x: number; y: number; scale?: number } | null, hoverMs = ms) => {
    const time = scene.introMs === INTRO_MS ? ms : Math.min(INTRO_MS, ms * INTRO_MS / scene.introMs)
    animator.frame(time, pointer, hoverMs)
    scene.draw(ctx, vm, reducedMotion ? Infinity : plan.dial ? ms : time, width, zones => animator.draw(ctx, zones), plan)
  }
}

// Call after loadFonts(), with the same filtered card used for playback.
export function renderSquare(scene: Scene, vm: SceneVM, canvas1080: HTMLCanvasElement) {
  canvas1080.width = canvas1080.height = 1080
  renderer({ scene, vm }, 1080, true)(canvas1080.getContext('2d')!, 0, null)
}
