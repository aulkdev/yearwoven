import { bigOneDetail } from '../woven/dial.js'
import { defineScene } from '../type.js'

export const bigOne = defineScene({
  id: 'bigOne', art: 'dial', intro: 'sweep',
  copy(vm) {
    const { biggest, session } = vm.texts
    const longest = vm.data.longestSession as { project?: string } | undefined
    return {
      headline: session && longest?.project ? session.slice(0, -1) + ', in ' + longest.project + '.' : session || biggest,
      details: [session ? biggest : '', bigOneDetail(vm)],
    }
  },
})
