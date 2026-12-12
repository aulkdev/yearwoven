import type { Scene } from '../story.js'
import { typeset } from '../type.js'

export const bigOne: Scene = {
  id: 'bigOne', art: 'fingerprint', intro: 'resolve', holdMs: 4500,
  draw(ctx, vm, t, size) {
    const { line, biggest, session } = vm.texts
    const longest = vm.data.longestSession as { project?: string } | undefined
    typeset(ctx, vm, t, size, {
      headline: line || biggest, details: [line && line !== biggest ? biggest : '', session, longest?.project ?? ''],
    })
  },
}
