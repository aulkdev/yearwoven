import { copy } from '../../core/copy.js'
import { defineScene } from '../type.js'

export const fuel = defineScene({
  id: 'fuel', art: 'fingerprint', intro: 'sweep',
  copy(vm) {
    const projects = vm.data.byProject as { label: string; costUsd: number; costEstimated: boolean }[] | undefined
    const models = vm.data.byModel as { name: string; costUsd: number }[] | undefined
    const price = copy.price
    const details = [vm.texts.cost]
    const detailInks: Record<number, number> = {}
    if (projects?.length) {
      detailInks[details.length] = 5
      details.push('Top projects', ...projects.slice(0, 3).map(p => p.label + ' · ' + (p.costEstimated ? '≈ ' : '') + price(p.costUsd)))
    }
    const unlinked = vm.data.unlinkedUsd
    if (typeof unlinked === 'number')
      details.push('Not linked to a project · ' + (unlinked < .01 ? '<' + price(.01) : price(unlinked)))
    if (models?.length) {
      detailInks[details.length] = 2
      details.push('Top models', ...models.slice(0, 3).map(m => m.name + ' · ' + price(m.costUsd)))
    }
    return { headline: [vm.texts.tokens], count: true, details, detailInks }
  },
})
