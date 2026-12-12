import type { Scene } from '../story.js'
import { personaParts, typeset } from '../type.js'

export const summary: Scene = {
  id: 'summary', art: 'fingerprint', intro: 'settled', holdMs: Infinity,
  draw(ctx, vm, t, size) {
    const { year, heading, title, days, streak, sessions, hours, cost } = vm.texts
    const { persona, edition } = personaParts(title)
    typeset(ctx, vm, t, size, {
      kicker: [heading, year, edition].filter(Boolean).join(' · '), headline: persona,
      details: [[days, streak, sessions].join(' · '), hours, cost],
    })
  },
}
