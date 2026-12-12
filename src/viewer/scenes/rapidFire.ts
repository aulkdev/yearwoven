import type { Scene } from '../story.js'
import { typeset } from '../type.js'

export const rapidFire: Scene = {
  id: 'rapidFire', art: 'wave', intro: 'resolve', holdMs: 1600,
  draw(ctx, vm, t, size) {
    const index = Number(vm.data.index ?? 0)
    const lines = vm.data.lines as string[]
    typeset(ctx, vm, t, size, {
      kicker: `Rapid fire   /   0${index + 1} of 0${lines.length}`,
      headline: lines[index], count: true, accent: index * 3 % 12,
      align: index % 2 ? 'right' : 'left',
    })
  },
}
