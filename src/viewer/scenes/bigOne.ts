import { defineScene } from '../type.js'

export const bigOne = defineScene({
  id: 'bigOne', art: 'fingerprint', intro: 'sweep', holdMs: 4500,
  copy(vm) {
    const { line, biggest, session } = vm.texts
    const longest = vm.data.longestSession as { project?: string } | undefined
    return {
      headline: biggest, details: [line && line !== biggest ? line : '', session, longest?.project ?? ''],
    }
  },
})
