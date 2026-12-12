export const RAMP = ' ·:;+=*#%@'
export const MONTHS: string[] = [
  '#ff7a59', '#ff9e4a', '#ffc94a', '#d8f25a', '#7ee08a', '#3fd6c0',
  '#41b5ff', '#6b8cff', '#9a7bff', '#c96bff', '#ff6bd0', '#ff6b8a',
]
export const PAPER = '#0d0c0b'
export const TEXT = '#f3eee4'

// Every time a channel rounds up on the way to white, the sum of the
// three channel increments increases by one. Use that sum as a lookup
// index to get the exact rounded CSS colour without allocating per frame.
function gradient(hex: string) {
  const rgb = parseInt(hex.slice(1), 16)
  const channels = [rgb >> 16, rgb >> 8 & 255, rgb & 255]
  const [r, g, b] = channels
  const steps = channels.flatMap((v, channel) =>
    Array.from({ length: 255 - v }, (_, i) => ({ channel, at: (i + .5) / (255 - v) })))
  const shades = [hex]
  for (const step of steps.sort((a, b) => a.at - b.at)) {
    if (step.at > .45) break
    channels[step.channel]++
    shades.push(`rgb(${channels[0]},${channels[1]},${channels[2]})`)
  }
  return {
    shades,
    lighten(k: number) {
      return shades[Math.round((255 - r) * k) + Math.round((255 - g) * k) + Math.round((255 - b) * k)]
    },
  }
}

export const colours = [...MONTHS, TEXT].map(gradient)
