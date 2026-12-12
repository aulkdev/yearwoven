import { angle, mark, type Cell } from './grid.js'

// The title may come from enrichment. Prefer an explicit time in the
// visible persona and use the peak hour for titles without a time cue.
export function skyPainter(title: string, hour: number) {
  const phase = /\b(?:midnight|night|nocturnal|moon)\b/i.test(title) ? 'night'
    : /\b(?:dawn|sunrise|early|morning)\b/i.test(title) ? 'dawn'
    : /\b(?:evening|twilight|sunset|dusk|after[- ]hours)\b/i.test(title) ? 'evening'
    : /\b(?:daylight|day|noon|nine-to-ship|full-time)\b/i.test(title) ? 'day'
    : hour < 5 ? 'night' : hour < 9 ? 'dawn' : hour < 18 ? 'day' : 'evening'
  const palette = { night: [8, 7, 6, 5], dawn: [11, 0, 1, 2], day: [5, 4, 3, 2], evening: [8, 10, 11, 0] }[phase]
  return (c: Cell, x: number, y: number) => {
    // Coordinates span -1..1 horizontally, 0..1 from horizon to zenith.
    if (y < 0 || y > 1 || Math.abs(x) > 1) return
    const full = phase === 'day' || phase === 'night'
    const radius = full ? .38 : phase === 'dawn' ? .74 : .83
    const dy = y - (full ? .5 : phase === 'dawn' ? .06 : -.23)
    const r = Math.hypot(x, dy) / radius
    if (r < 1 && (full || y > .08)) {
      if (phase === 'night' && Math.hypot(x - .15, dy - .08) < .33) return
      mark(c, palette[Math.min(3, Math.floor(y * 4))], (1 - .55 * r) * (Math.floor(r * 7) % 2 ? .72 : 1))
    } else if (phase !== 'night' && y > .1 && r < 1.32 && Math.abs(Math.sin(angle(x, dy) * Math.PI * 24)) < .36) {
      mark(c, palette[2], (1.32 - r) * 2)
    } else if (!full && y <= .08) mark(c, palette[1], 1 - Math.abs(x) * .8)
  }
}
