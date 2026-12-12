import { personaParts, defineScene } from '../type.js'

export const summary = defineScene({
  id: 'summary', art: 'fingerprint', intro: 'settled', holdMs: Infinity,
  copy(vm) {
    const { year, heading, title, days, streak, sessions, hours, cost } = vm.texts
    const { persona, edition } = personaParts(title)
    return {
      kicker: [heading, year, edition].filter(Boolean).join(' · '), headline: persona,
      details: [days + ' · ' + streak, [sessions, hours].filter(Boolean).join(' · '), cost],
    }
  },
})
