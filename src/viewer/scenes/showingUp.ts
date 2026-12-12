import { barCenter } from '../woven/arts.js'
import { defineScene } from '../type.js'

export const showingUp = defineScene({
  id: 'showingUp', art: 'bars', intro: 'rise', holdMs: 4500,
  copy(vm) {
    const { days, streak, hours } = vm.texts
    return {
      headline: days, count: true, countDetails: true, details: [streak, hours],
      labels: [...'JFMAMJJASOND'].map((text, ink) => ({ text, x: barCenter(ink, 12), y: .855, ink })),
    }
  },
})
