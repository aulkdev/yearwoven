import { defineScene } from '../type.js'
import { medalSlots } from '../woven/arts.js'

const symbols = new Map([
  ['streak7', '7'], ['streak30', '30'], ['centurion', 'C'], ['fullCalendar', '#'],
  ['midnightOil', '*'], ['longHaul', '∞'], ['modelCollector', '{}'], ['toolbox', '+'],
  ['bilingual', '<>'], ['commitMachine', '>_'], ['polite', ':)'],
])

export const badges = defineScene({
  id: 'badges', art: 'medals', intro: 'resolve',
  copy(vm) {
    const badges = vm.data.badges as { id: string; name: string }[]
    return {
      headline: badges.length + (badges.length === 1 ? ' badge' : ' badges'), count: true, kicker: 'You earned',
      labels: medalSlots(badges.length).flatMap(({ x, y, r, labelOffset, labelWidth }, i) => [
        { text: symbols.get(badges[i].id) ?? String(i + 1), x, y, ink: i, size: r < .08 ? 24 : r * 435 },
        { text: badges[i].name, x, y: y + labelOffset, width: labelWidth },
      ]),
    }
  },
})
