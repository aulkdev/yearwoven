import { defineScene } from '../type.js'
import { barCenter, barInk } from '../woven/arts.js'

const metrics = [
  ['sessionMinutes', 'Minutes'],
  ['autonomy', 'Tool calls'],
  ['interruptsPerSession', 'Interruptions'],
]

function growthLabels(early: number, late: number) {
  let decimals = Math.max(early, late) < 1 ? 2 : 1
  while (early !== late && decimals < 3 && early.toFixed(decimals) === late.toFixed(decimals)) decimals++
  const labels = [early, late].map(value =>
    value > 0 && value < 0.001 ? '<0.001' : value.toFixed(decimals))
  // Keep the direction visible when even the most precise labels still tie.
  if (early !== late && labels[0] === labels[1]) labels[1] += late > early ? '↑' : '↓'
  return labels
}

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
          ...growthLabels(early, late).flatMap((text, j) => {
            const index = i * 3 + j
            const x = barCenter(index, 8)
            const ink = barInk(index, 8)
            return [
              { text, x, y: .747, ink, size: 33, width: 108 },
              { text: j ? 'Last' : 'First', x, y: .782, ink, width: 105 },
            ]
          }),
        ]
      }),
      details: [vm.texts.span],
    }
  },
})
