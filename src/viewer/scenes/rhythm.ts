import { defineScene } from '../type.js'

export const rhythm = defineScene({
  id: 'rhythm', art: 'clock', intro: 'fillHours', holdMs: 4500,
  copy(vm) {
    return {
      headline: vm.texts.peak, kicker: 'Your rhythm · peak hours',
      labels: [
        { text: '0', x: .5, y: .31 }, { text: '6', x: .79, y: .6 },
        { text: '12', x: .5, y: .89 }, { text: '18', x: .21, y: .6 },
      ],
    }
  },
})
