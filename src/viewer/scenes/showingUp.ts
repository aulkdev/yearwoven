import type { Scene } from '../story.js'
import { typeset } from '../type.js'

export const showingUp: Scene = {
  id: 'showingUp', art: 'bars', intro: 'rise', holdMs: 4500,
  draw(ctx, vm, t, size) {
    const { days, streak, hours } = vm.texts
    typeset(ctx, vm, t, size, { headline: days, count: true, countDetails: true, details: [streak, hours] })
  },
}
