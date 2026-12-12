import { defineScene } from '../type.js'
import { barCenter, barInk } from '../woven/arts.js'

export const growth = defineScene({
  id: 'growth', art: 'bars', intro: 'roll', holdMs: 5000,
  copy(vm) {
    return {
      headline: vm.texts.line, count: true,
      labels: ['Min/session', 'Tools/prompt', 'Stops/session'].flatMap((text, i) => [
        { text, x: barCenter(3 * i + .5, 8), y: .869 },
        ...['First', 'Last'].map((period, j) => {
          const index = i * 3 + j
          return { text: period, x: barCenter(index, 8), y: .825, ink: barInk(index, 8) }
        }),
      ]),
      details: ['First vs. last 90 days of coverage'],
    }
  },
})
