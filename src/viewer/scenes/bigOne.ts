import { defineScene } from '../type.js'

export const bigOne = defineScene({
  id: 'bigOne', art: 'fingerprint', intro: 'sweep',
  copy(vm) {
    const { line, biggest, session } = vm.texts
    const longest = vm.data.longestSession as { project?: string } | undefined
    return {
      headline: session && longest?.project ? session.slice(0, -1) + ', in ' + longest.project + '.' : session || biggest,
      details: [session ? biggest : '', line && line !== biggest ? line : ''],
    }
  },
})
