import { personaParts, defineScene } from '../type.js'

export const title = defineScene({
  id: 'title', art: 'fingerprint', intro: 'sweep', holdMs: 6500,
  copy(vm) {
    const { persona, edition } = personaParts(vm.texts.title)
    return {
      headline: persona, kicker: [vm.texts.heading, edition].filter(Boolean).join(' · '),
      details: [vm.texts.why], accent: 2,
    }
  },
})
