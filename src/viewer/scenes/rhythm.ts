import type { Scene } from '../story.js'
import { typeset } from '../type.js'

export const rhythm: Scene = {
  id: 'rhythm', art: 'clock', intro: 'fillHours', holdMs: 4500,
  draw(ctx, vm, t, size) {
    typeset(ctx, vm, t, size, { headline: vm.texts.peak, kicker: 'Your rhythm · peak hours' })
  },
}
