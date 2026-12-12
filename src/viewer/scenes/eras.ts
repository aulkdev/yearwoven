import { defineScene } from '../type.js'

export const eras = defineScene({
  id: 'eras', art: 'wave', intro: 'roll', holdMs: 6000,
  copy(vm) {
    const chapters = vm.data.eras as { label: string }[]
    return { headline: chapters.map(c => c.label).join(' / '), align: 'left' }
  },
})
