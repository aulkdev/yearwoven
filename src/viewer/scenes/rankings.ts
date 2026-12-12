import type { Rank } from '../../core/viewmodel.js'
import { groups, score } from '../board.js'
import { defineScene } from '../type.js'

export function ranking(id: 'yourTop' | 'topModels' | 'topMoves' | 'topProjects' | 'topTopics') {
  return defineScene({
    id, art: 'board', intro: 'resolve',
    copy(vm) {
      const units = {
        yourTop: 'Prompts', topModels: 'Your crew', topMoves: 'Tool calls',
        topProjects: vm.data.commits ? 'Active days · commits' : 'Active days', topTopics: 'What you worked on',
      }
      const shares = (vm.data.shares as Rank[] | undefined)?.map(s => 'Prompts · ' + s.label) ?? []
      const list = groups(vm)
      const details = list.flatMap(g => g.rows.map(r => [g.label, r.label, score(r, id)].filter(Boolean).join(' · ')))
      if (id === 'topModels') details.unshift(...shares, 'Messages by model family')
      if (id === 'topProjects') details.unshift(vm.texts.projects, vm.texts.activity)
      return {
        headline: id === 'topTopics' && list[0].rows.length < 3 ? 'Your top topic' : vm.texts.heading,
        kicker: units[id], details,
      }
    },
  })
}
