import type { Scene } from '../story.js'
import { typeset } from '../type.js'

export const fuel: Scene = {
  id: 'fuel', art: 'fingerprint', intro: 'sweep', holdMs: 4500,
  draw(ctx, vm, t, size) {
    const projects = vm.data.byProject as { label: string; costUsd: number }[] | undefined
    const models = vm.data.byModel as { name: string; costUsd: number }[] | undefined
    const price = (usd: number) => '$' + usd.toFixed(2)
    const details = [vm.texts.cost]
    if (projects?.length) details.push(projects.slice(0, 3).map(p => p.label + ' ' + price(p.costUsd)).join(' · '))
    if (models?.length) details.push(models.slice(0, 3).map(m => m.name + ' ' + price(m.costUsd)).join(' · '))
    typeset(ctx, vm, t, size, { headline: vm.texts.tokens, count: true, details })
  },
}
