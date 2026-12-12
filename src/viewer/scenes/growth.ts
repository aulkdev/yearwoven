import { number } from '../../core/copy.js'
import { defineScene } from '../type.js'
import { barCenter, barInk } from '../woven/arts.js'

const metrics = [
  ['sessionMinutes', 'Minutes'],
  ['autonomy', 'Tool calls'],
  ['interruptsPerSession', 'Interruptions'],
]

export const growth = defineScene({
  id: 'growth', art: 'bars', intro: 'roll',
  copy(vm) {
    return {
      headline: vm.texts.line, count: true,
      labels: metrics.flatMap(([key, text], i) => {
        const { early, late } = vm.data[key] as { early: number; late: number }
        const x = barCenter(3 * i + .5, 8)
        return [
          { text, x, y: .828 },
          { text: i === 1 ? 'per prompt' : 'per session', x, y: .86 },
          ...[early, late].flatMap((value, j) => {
            const index = i * 3 + j
            const x = barCenter(index, 8)
            const ink = barInk(index, 8)
            const text = value < 1 ? String(Number(value.toFixed(3))) : number(value)
            return [
              { text, x, y: .747, ink, size: 33, width: 108 },
              { text: j ? 'Last' : 'First', x, y: .782, ink, width: 105 },
            ]
          }),
        ]
      }),
      details: ['Your first 90 days vs. your last 90 days'],
    }
  },
})
