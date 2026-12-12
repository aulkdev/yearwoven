// Use the same calendar and hour cycle regardless of the host locale.
export function localClock(timeZone: string) {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  })
  return (ts: number) => {
    const { year, month, day, hour, minute } = Object.fromEntries(
      format.formatToParts(ts).map(part => [part.type, part.value]),
    )
    return { date: `${year}-${month}-${day}`, hour: Number(hour), minute: Number(minute) }
  }
}

export function calendar(year: number): string[] {
  const dates: string[] = []
  // Walk calendar labels in UTC so daylight saving cannot skip or repeat a date.
  for (let ts = Date.UTC(year, 0); ts < Date.UTC(year + 1, 0); ts += 86400000)
    dates.push(new Date(ts).toISOString().slice(0, 10))
  return dates
}
