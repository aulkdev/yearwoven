// Bins are relative to the first event, even when it precedes the first prompt.
export const slotMs = 15 * 60000
export const maxSlots = 4 * 96

export interface SessionTrace {
  start?: string
  activity?: number[]
  // Only present when the session clock includes idle gaps excluded from minutes.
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
