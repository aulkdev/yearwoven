import { defineScene } from '../type.js'

export const fuel = defineScene({
  id: 'fuel', art: 'fingerprint', intro: 'sweep', holdMs: 4500,
  copy(vm) {
    const projects = vm.data.byProject as { label: string; costUsd: number }[] | undefined
    const models = vm.data.byModel as { name: string; costUsd: number }[] | undefined
    const price = (usd: number) => '$' + usd.toFixed(2)
    const details = [vm.texts.cost]
    if (projects?.length) details.push(...projects.slice(0, 3).map(p => p.label + ' · ' + price(p.costUsd)))
    if (models?.length) details.push(...models.slice(0, 3).map(m => m.name + ' · ' + price(m.costUsd)))
    return { headline: [vm.texts.tokens], count: true, details }
  },
})
