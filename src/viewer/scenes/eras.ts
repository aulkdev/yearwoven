import type { Scene } from '../story.js'
import { typeset } from '../type.js'

export const eras: Scene = {
  id: 'eras', art: 'wave', intro: 'roll', holdMs: 6000,
  draw(ctx, vm, t, size) {
    const chapters = vm.data.eras as { label: string }[]
    typeset(ctx, vm, t, size, { headline: chapters.map(c => c.label).join(' / '), align: 'left' })
  },
}
