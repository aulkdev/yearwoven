export type SourceId = 'claude-code' | 'codex' | 'claude-web' | 'chatgpt'
export type PhraseKey = 'thanks' | 'please' | 'sorry' | 'wait' | 'perfect' | 'wtf' | 'lgtm' | 'again'
export type ToolCategory = 'edit' | 'read' | 'search' | 'shell' | 'web' | 'agent' | 'other'

export interface Tokens {
  input: number
  output: number
  cacheWrite: number
  cacheRead: number
}

export interface ActivityEvent {
  source: SourceId
  sessionKey: string // sha256(source+sessionId).slice(0,16)
  ts: number // epoch ms
  kind: 'prompt' | 'assistant' | 'tool' | 'interrupt' | 'commit'
  project?: string // label only
  model?: string
  tokens?: Tokens
  messageKey?: string
  tool?: string
  phraseHits?: Partial<Record<PhraseKey, number>>
  commit?: { key: string; added: number; deleted: number }
  text?: string
}

export interface Coverage {
  from: string
  to: string
  transcriptFrom?: string
}

export interface DayAgg {
  prompts: number
  assistant: number
  tools: number
  interrupts: number
  sessions: string[]
  minutes: number
  tokens: Tokens
  bySource: Record<SourceId, number>
  midnightPrompt: boolean
}

export interface SessionAgg {
  source: SourceId
  first: number
  last: number
  prompts: number
  tools: number
  project?: string
  minutes: number
}

export interface ProjectAgg {
  sessions: string[]
  days: string[]
  prompts: number
  tools: number
  commitKeys: string[]
  added: number
  deleted: number
  hours: number[]
  tokensByModel: Record<string, Tokens>
}

export interface RawAggregates {
  year: number
  timeZone: string
  days: Record<string, DayAgg>
  hours: number[]
  sessions: Record<string, SessionAgg>
  projects: Record<string, ProjectAgg>
  models: Record<string, Tokens & { messages: number }>
  tokensBySource: Partial<Record<SourceId, Record<string, Tokens>>>
  tools: Record<string, number>
  phrases: Record<PhraseKey, number>
  coverage: Partial<Record<SourceId, Coverage>>
  warnings: string[]
}

export interface Badge {
  id: string
  name: string
  tier?: 1 | 2 | 3
  value: number
}

type Comparison = { early: number; late: number }

export interface Stats {
  activeDays: number
  longestStreak: { days: number; from: string; to: string }
  currentStreak: number
  sessions: number
  agentRuns: number
  prompts: number
  toolCalls: number
  interrupts: number
  daily: number[]
  hours: number[]
  peakHours: [number, number]
  midnightDays?: number
  biggestDay: { date: string; prompts: number; minutes: number }
  longestSession: { minutes: number; prompts: number; project?: string }
  bySource: Record<SourceId, { sessions: number; agentRuns: number; prompts: number; share: number }>
  models: { name: string; family: string; tokens: Tokens; messages: number }[]
  tokens: Tokens & { total: number }
  cost: {
    usd: number
    byModel: Record<string, number>
    bySource: Record<SourceId, number>
    byProject: Record<string, number>
    unpriced: string[]
    asOf: string
  }
  toolCategories: Record<ToolCategory, number>
  phrases: Record<PhraseKey, number>
  projects: {
    label: string
    sessions: number
    activeDays: number
    prompts: number
    commits: number
    added: number
    deleted: number
    peakHour: number
    costUsd: number
  }[]
  commits: { count: number; added: number; deleted: number }
  growth: { sessionMinutes: Comparison; autonomy: Comparison; interruptsPerSession: Comparison }
  months: number[]
  coverage: RawAggregates['coverage']
  badges: Badge[]
}
