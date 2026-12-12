import type { Scene } from '../story.js'
import { typeset } from '../type.js'
import type { SourceId } from '../../core/types.js'

export const crew: Scene = {
  id: 'crew', art: 'bars', intro: 'rise', holdMs: 4500,
  draw(ctx, vm, t, size) {
    const sources = vm.data.sources as { source: SourceId; share: number }[]
    const models = vm.data.models as { name: string }[]
    const names = { 'claude-code': 'Claude Code', codex: 'Codex', 'claude-web': 'Claude', chatgpt: 'ChatGPT' }
    typeset(ctx, vm, t, size, {
      headline: sources.map(s => names[s.source] + ' ' + Math.round(s.share * 100) + '%').join(' / ') || models[0].name,
      count: true, details: [models.map(m => m.name).join(' · ')],
    })
  },
}
