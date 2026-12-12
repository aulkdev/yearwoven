import type { Rank } from '../../core/viewmodel.js'
import { groups, score } from '../board.js'
import { defineScene } from '../type.js'

export function ranking(id: 'yourTop' | 'topModels' | 'topMoves' | 'topProjects' | 'topTopics') {
  return defineScene({
    id, art: 'board', intro: 'resolve',
    copy(vm) {
      const units = {
        yourTop: 'Prompts', topModels: 'Messages by model family', topMoves: 'Tool calls',
        topProjects: 'Active days · commits', topTopics: 'Topic matches',
      }
      const shares = (vm.data.shares as Rank[] | undefined)?.map(s => s.label) ?? []
      return {
        headline: vm.texts.heading, kicker: [units[id], vm.texts.sessions].filter(Boolean).join(' · '),
        details: [...shares, ...groups(vm).flatMap(g => g.rows.map(r => [g.label, r.label, score(r)].filter(Boolean).join(' · ')))],
      }
    },
  })
}
