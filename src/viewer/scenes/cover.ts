import { defineScene } from '../type.js'

export const cover = defineScene({
  id: 'cover', art: 'fingerprint', intro: 'sweep', holdMs: 5500,
  copy(vm) {
    return { headline: vm.texts.year, countDetails: true, details: [vm.texts.sessions] }
  },
})
