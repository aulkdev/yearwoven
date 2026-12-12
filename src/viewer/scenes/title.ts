import type { Scene } from '../story.js'
import { personaParts, typeset } from '../type.js'

export const title: Scene = {
  id: 'title', art: 'fingerprint', intro: 'sweep', holdMs: 6500,
  draw(ctx, vm, t, size) {
    const { persona, edition } = personaParts(vm.texts.title)
    typeset(ctx, vm, t, size, {
      headline: persona, kicker: [vm.texts.heading, edition].filter(Boolean).join(' · '),
      details: [vm.texts.why], accent: 2,
    })
  },
}
