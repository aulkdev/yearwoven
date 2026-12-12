import { defineScene } from '../type.js'

export interface Era { label: string; range: string; start: number; end: number; rate: number }

export const eras = defineScene({
  id: 'eras', art: 'board', intro: 'roll',
  copy(vm) {
    const eras = vm.data.eras as Era[]
    return {
      headline: `Your year had ${eras.length} ${eras.length === 1 ? 'era' : 'eras'}`,
      details: eras.map(e => e.range + ' · ' + e.label),
    }
  },
})
