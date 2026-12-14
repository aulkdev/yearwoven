import type { SessionAgg } from './types.js'

// Bins are relative to the first event, even when it precedes the first prompt.
export const slotMs = 15 * 60000
export const maxLaps = 7
export const maxSlots = maxLaps * 96

export interface SessionTrace {
  start?: string
  activity?: number[]
  // Stretch span when it differs from session-wide active minutes.
  elapsedMinutes?: number
}

export function validTrace({ start, activity, elapsedMinutes }: Record<string, unknown>) {
  if (start !== undefined) {
    if (typeof start !== 'string' || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(start)) return false
    const time = Date.parse(start + 'Z')
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 16) !== start) return false
  }
  return (activity === undefined || Array.isArray(activity) && activity.length <= maxSlots &&
    activity.every(n => Number.isSafeInteger(n) && n >= 0)) &&
    (elapsedMinutes === undefined || typeof elapsedMinutes === 'number' && Number.isFinite(elapsedMinutes) && elapsedMinutes >= 0)
}

const gapMinutes = 6 * 60

export function stretchProject(session: SessionAgg) {
  return session.stretchProject === undefined ? session.project : session.stretchProject ?? undefined
}

export function stretchFromHistory(session: SessionAgg) {
  return !!(session.historyOnly || session.stretchHistoryOnly)
}

// Only a transcript dial can supply an implicit total. Older mixed saves
// with a history dial have no measurement unless one was saved separately.
export function transcriptMinutes(session: SessionAgg) {
  if (!session.prompts || session.historyOnly) return undefined
  return session.transcriptMinutes ?? (session.stretchHistoryOnly ? undefined : session.minutes)
}

export function stretchMinutes(session: SessionAgg) {
  const span = session.elapsedMinutes ?? (session.start ? session.minutes : (session.last - session.first) / 60000)
  // Older files kept no event timeline. A longer span is only provably
  // continuous if the time it excludes could not hide a six-hour gap.
  if (session.stretchPrompts === undefined && span > gapMinutes && span - session.minutes > gapMinutes) return undefined
  return span
}

// Both timelines are sorted. Keep the whole winning recording together,
// breaking ties by prompt count and then earliest start.
export function longestStretch(times: number[], prompts: number[]) {
  let best = { start: times[0], elapsed: 0, count: 0 }
  let first = 0, nextPrompt = 0
  for (let i = 0; i < times.length; i++) {
    if (i + 1 < times.length && times[i + 1] - times[i] <= gapMinutes * 60000) continue
    const start = times[first], elapsed = times[i] - start
    const before = nextPrompt
    while (nextPrompt < prompts.length && prompts[nextPrompt] <= times[i]) nextPrompt++
    const count = nextPrompt - before
    if (elapsed > best.elapsed || (elapsed === best.elapsed && count > best.count))
      best = { start, elapsed, count }
    first = i + 1
  }
  return best
}
