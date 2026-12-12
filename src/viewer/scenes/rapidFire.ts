import { defineScene } from '../type.js'

export const rapidFire = defineScene({
  id: 'rapidFire', art: 'wave', intro: 'resolve', holdMs: 1600,
  copy(vm) {
    const index = Number(vm.data.index ?? 0)
    const lines = vm.data.lines as string[]
    return {
      kicker: `Rapid fire   /   0${index + 1} of 0${lines.length}`,
      headline: lines[index], details: [vm.texts.kicker], count: true, accent: index * 3 % 12,
      align: 'center',
    }
  },
})
