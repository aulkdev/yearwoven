import { defineScene } from '../type.js'

export const cover = defineScene({
  id: 'cover', art: 'fingerprint', intro: 'sweep',
  copy(vm) {
    return { headline: vm.texts.year, countDetails: true, details: [vm.texts.usage ?? vm.texts.days ?? vm.texts.sessions] }
  },
})
