import type { Scene } from '../story.js'
import { typeset } from '../type.js'
import { number } from '../../core/copy.js'

export const explored: Scene = {
  id: 'explored', art: 'wave', intro: 'roll', holdMs: 6000,
  draw(ctx, vm, t, size) {
    const topics = vm.data.topics as { label: string; count?: number }[]
    const labels = topics.map(({ label, count }) =>
      vm.mode === 'reveal' && count !== undefined ? label + ' ×' + number(count) : label)
    typeset(ctx, vm, t, size, {
      headline: labels.length ? [...new Set(labels)].join(' / ') : vm.texts.sessions,
      details: labels.length ? [vm.texts.sessions] : [], align: 'left',
    })
  },
}
