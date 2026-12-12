import type { Scene } from '../story.js'
import { typeset } from '../type.js'

export const growth: Scene = {
  id: 'growth', art: 'bars', intro: 'roll', holdMs: 5000,
  draw(ctx, vm, t, size) {
    typeset(ctx, vm, t, size, { headline: vm.texts.line, count: true, align: 'left' })
  },
}
