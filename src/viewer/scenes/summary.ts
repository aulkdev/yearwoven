import { personaParts } from '../../core/copy.js'
import { defineScene } from '../type.js'

export const summary = defineScene({
  id: 'summary', art: 'board', intro: 'resolve',
  copy(vm) {
    const { year, heading, title } = vm.texts
    const { persona, edition } = personaParts(title)
    return {
      kicker: [heading, year, edition].filter(Boolean).join(' · '), headline: persona,
      details: (vm.data.panels as string[][]).map(pair => pair.join(' · ')),
    }
  },
})
