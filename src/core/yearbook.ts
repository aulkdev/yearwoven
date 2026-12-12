import type { Enrichment, SourceId, Stats } from './types.js'

export interface Yearbook {
  kind: 'yearwoven.yearbook'
  schemaVersion: 1
  meta: {
    year: number
    generatedAt: string
    sources: SourceId[]
    machines: number
    tool: string
    coverage: Stats['coverage']
    timeZone: string
  }
  stats: Stats
  enrichment?: Enrichment
}
