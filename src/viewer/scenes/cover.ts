import type { Scene } from '../story.js'
import { typeset } from '../type.js'

export const cover: Scene = {
  id: 'cover', art: 'fingerprint', intro: 'sweep', holdMs: 5500,
  draw(ctx, vm, t, size) {
    typeset(ctx, vm, t, size, { headline: vm.texts.year, countDetails: true, details: [vm.texts.sessions] })
  },
}
