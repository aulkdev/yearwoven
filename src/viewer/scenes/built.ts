import type { Scene } from '../story.js'
import { typeset } from '../type.js'
import { copy, number } from '../../core/copy.js'

export const built: Scene = {
  id: 'built', art: 'constellation', intro: 'resolve', holdMs: 6000,
  draw(ctx, vm, t, size) {
    const projects = vm.data.projects as { label: string; sessions: number; commits: number }[] | undefined
    const [top] = vm.data.categories as { label: string; count: number }[]
    const details = projects?.length
      ? projects.map(p => p.label + '  ·  ' + (p.commits ? copy.commits(p.commits) : copy.sessions(p.sessions)))
      : [top && `Top tool category · ${top.label} ×${number(top.count)}`]
    typeset(ctx, vm, t, size, {
      headline: vm.texts.projects, count: true, details: [vm.texts.commits, ...details], align: 'left',
    })
  },
}
