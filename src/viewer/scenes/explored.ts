import { defineScene } from '../type.js'
import { number } from '../../core/copy.js'

export const explored = defineScene({
  id: 'explored', art: 'wave', intro: 'roll', holdMs: 6000,
  copy(vm) {
    const topics = vm.data.topics as { label: string; count?: number }[]
    const labels = topics.map(({ label, count }) =>
      vm.mode === 'reveal' && count !== undefined ? label + ' ×' + number(count) : label)
    return {
      headline: labels.length ? [...new Set(labels)].join(' / ') : vm.texts.sessions,
      details: labels.length ? [vm.texts.sessions] : [],
    }
  },
})
