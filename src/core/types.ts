import type { SessionTrace } from './session.js'

export const sourceIds = ['claude-code', 'codex'] as const
export type SourceId = typeof sourceIds[number]
export type PhraseKey = 'thanks' | 'please' | 'sorry' | 'wait' | 'perfect' | 'wtf' | 'lgtm' | 'again'
export type ToolCategory = 'edit' | 'read' | 'search' | 'shell' | 'web' | 'agent' | 'other'

export interface TokenCounts {
  input: number
  output: number
  cacheWrite: number
  cacheRead: number
  cacheWrite1h?: number // subset of cacheWrite
}

export interface Tokens extends TokenCounts {
  longContext?: TokenCounts // subset of usage from requests above the model threshold
}

export interface ActivityEvent {
  source: SourceId
  sessionKey: string // sha256(source+sessionId).slice(0,16)
  ts: number // epoch ms
  sourceOrder?: number // original row position for readers that delay events
  kind: 'prompt' | 'assistant' | 'tool' | 'interrupt' | 'commit'
  project?: string // label only
  model?: string
  tokens?: Tokens
  dailyTotal?: boolean // aggregate usage with no observed session or message
  messageKey?: string
  tool?: string
  phraseHits?: Partial<Record<PhraseKey, number>>
  commit?: { key: string; added: number; deleted: number }
  text?: string
  historyOnly?: boolean
}

export interface Coverage {
  from: string
  to: string
  transcriptFrom?: string
  transcriptTo?: string
}

export interface DailyUsage {
  promptsByProject?: Record<string, number>
  unlinkedByModel?: Record<string, Tokens>
}

// Flat usage is retained as a separate pool for stats collected before source attribution.
export interface DayAgg extends DailyUsage {
  prompts: number
  assistant: number
  tools: number
  interrupts: number
  sessions: string[]
  minutes: number
  tokens: Tokens
  bySource: Record<SourceId, number>
  usageBySource?: Partial<Record<SourceId, DailyUsage>>
  slots: string // 96 local quarter-hours, midnight is the least significant bit
  midnightPrompt: boolean
}

export interface SessionAgg extends SessionTrace {
  stretchPrompts?: number
  stretchProject?: string | null // differs from session project, null when unlabelled
  // A merged dial can come from history or a legacy recording with fewer
  // prompts. Keep these separate from session totals and measured stretches.
  stretchHistoryOnly?: boolean
  legacyPrompts?: number
  // Maximum known transcript active time across merged recordings, independent of the dial.
  transcriptMinutes?: number
  historyOnly?: boolean
  interrupts?: number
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
  commitLines?: Record<string, { added: number; deleted: number }>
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
  overlap?: boolean
}

export interface Badge {
  id: string
  name: string
  tier?: 1 | 2 | 3
  value: number
}

type Comparison = { early: number; late: number }

export interface Stats {
  activeHours: number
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
  biggestDay: { date: string; prompts: number; activeMinutes: number }
  longestSession: SessionTrace & { lowerBound?: boolean; minutes: number; prompts: number; project?: string }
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
  mcpToolCalls?: number // subset of other, without private tool names
  toolCategories: Record<ToolCategory, number>
  phrases: Record<PhraseKey, number>
  projects: {
    label: string
    cliSessions?: number
    sessions: number
    activeDays: number
    prompts: number
    commits: number
    added: number
    deleted: number
    peakHour: number | null
    costUsd: number
    costEstimated?: boolean
  }[]
  commits: { count: number; added: number; deleted: number }
  growth: { sessionMinutes: Comparison; autonomy: Comparison; interruptsPerSession: Comparison }
  months: number[]
  coverage: RawAggregates['coverage']
  badges: Badge[]
}

export interface Tiered { public: string; reveal: string }
export interface Enrichment { schemaVersion: 1;
  categoryCounts?: Record<string, number>
  topics: { category: string /*public*/; label: string /*reveal*/; match: string[] /*keywords*/ ; count?: number /*filled locally*/ }[];
  eras: { from: string; to: string; label: Tiered }[];          // 3–4, ISO dates within the year
  title?: { text: string; emoji?: string; why: Tiered };
  rapidFire: { stat: string; line: Tiered }[];                   // 4–6; lines use {stat} placeholders
  bigOne?: Tiered; growth?: Tiered }
