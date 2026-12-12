import { defineScene } from '../type.js'
import { copy, number } from '../../core/copy.js'

export const built = defineScene({
  id: 'built', art: 'constellation', intro: 'resolve', holdMs: 6000,
  copy(vm) {
    const projects = vm.data.projects as { label: string; sessions: number; commits: number }[] | undefined
    const [top] = vm.data.categories as { label: string; count: number }[]
    const details = projects
      ? projects.map(p => p.label + '  ·  ' + (p.commits ? copy.commits(p.commits) : copy.sessions(p.sessions)))
      : [top && copy.move(top.label, top.count)]
    if (projects && projects.length < Number(vm.data.projectCount))
      details.push('+' + number(Number(vm.data.projectCount) - projects.length) + ' more')
    return {
      headline: vm.texts.projects, count: true, details: [vm.texts.commits, ...details],
    }
  },
})
