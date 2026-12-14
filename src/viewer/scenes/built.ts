import { defineScene } from '../type.js'
import { copy, number } from '../../core/copy.js'

export const built = defineScene({
  id: 'built', art: 'constellation', intro: 'resolve',
  copy(vm) {
    const projects = vm.data.projects as { label: string; sessions: number; commits: number; activeDays: number }[] | undefined
    const details = projects
      ? projects.map(p => {
        const activity = p.commits ? copy.commits(p.commits) : p.sessions ? copy.sessions(p.sessions) : copy.days(p.activeDays)
        return p.label + '  ·  ' + activity
      })
      : []
    if (projects && projects.length < Number(vm.data.projectCount))
      details.push('+' + number(Number(vm.data.projectCount) - projects.length) + ' more')
    return {
      headline: vm.texts.projects, count: true, details: [vm.texts.activity, vm.texts.commits, ...details],
    }
  },
})
