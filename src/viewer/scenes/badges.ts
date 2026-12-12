import type { Scene } from '../story.js'
import { typeset } from '../type.js'

export const badges: Scene = {
  id: 'badges', art: 'medals', intro: 'resolve', holdMs: 5000,
  draw(ctx, vm, t, size) {
    const badges = vm.data.badges as { name: string }[]
    typeset(ctx, vm, t, size, {
      headline: badges.map(b => b.name).join(' · '), kicker: 'Badges  /  ' + badges.length + ' earned',
    })
  },
}
