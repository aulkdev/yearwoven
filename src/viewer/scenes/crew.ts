import type { SourceId } from '../../core/types.js'
import { defineScene } from '../type.js'
import { barCenter, barInk } from '../woven/arts.js'

const names = { 'claude-code': 'Claude Code', codex: 'Codex', 'claude-web': 'Claude', chatgpt: 'ChatGPT' }

export const crew = defineScene({
  id: 'crew', art: 'bars', intro: 'rise', holdMs: 4500,
  copy(vm) {
    const sources = vm.data.sources as { source: SourceId; share: number }[]
    const models = vm.data.models as { name: string }[]
    const rows = sources.map(s => names[s.source] + ' ' + Math.round(s.share * 100) + '%')
    const inks = rows.map((_, i) => barInk(i, rows.length))
    return {
      headline: rows.length ? rows : models[0].name, inks, count: !!rows.length,
      details: rows.length ? [models.map(m => m.name).join(' · ')] : [],
      labels: rows.map((text, i) => ({
        text: text.replace('Claude Code', 'Claude'), x: barCenter(i, rows.length), y: .855, ink: inks[i],
      })),
    }
  },
})
