import { defineScene } from '../type.js'
import { copy, number } from '../../core/copy.js'

export const built = defineScene({
  id: 'built', art: 'constellation', intro: 'resolve',
  copy(vm) {
    const projects = vm.data.projects as { label: string; sessions: number; commits: number }[] | undefined
    const details = projects
      ? projects.map(p => p.label + '  ·  ' + (p.commits ? copy.commits(p.commits) : copy.sessions(p.sessions)))
      : []
    if (projects && projects.length < Number(vm.data.projectCount))
      details.push('+' + number(Number(vm.data.projectCount) - projects.length) + ' more')
    return {
      headline: vm.texts.projects, count: true, details: [vm.texts.activity, vm.texts.commits, ...details],
    }
  },
})
