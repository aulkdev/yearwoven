import type { Stats } from './types.js'

const normal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const compact = new Intl.NumberFormat('en-US', { notation: 'compact' })
const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
export const number = (value: number) => (value >= 10000 ? compact : normal).format(value)

const titles = [
  ['The Midnight Tinkerer', 'The Night Shift Builder', 'The Nocturnal Architect'],
  ['The Sunrise Sketcher', 'The Early Commit', 'The Dawn Patrol Engineer'],
  ['The Daylight Dabbler', 'The Nine-to-Ship', 'The Full-Time Collaborator'],
  ['The Evening Explorer', 'The After-Hours Builder', 'The Twilight Shipper'],
]

export function fallbackTitle(s: Stats) {
  const hour = s.peakHours[0]
  const row = hour < 5 ? 0 : hour < 9 ? 1 : hour < 18 ? 2 : 3
  const col = s.activeDays < 60 ? 0 : s.activeDays < 150 ? 1 : 2
  return titles[row][col] + (s.badges.some(b => b.id === 'bilingual') ? ' (bilingual edition)' : '')
}

export function rapidLines(s: Stats, transcripts: boolean) {
  return [
    s.phrases.thanks && `You said thanks ${number(s.phrases.thanks)} times. Your AI noticed.`,
    transcripts && s.interrupts && `You interrupted your AI ${number(s.interrupts)} times. It forgives you.`,
    s.biggestDay.prompts && `${number(s.biggestDay.prompts)} prompts in a single day.`,
    transcripts && s.toolCalls && `${number(s.toolCalls)} tool calls. Quite the toolkit.`,
    `${number(s.sessions)} conversations started.`,
    `${number(s.activeDays)} days together.`,
    `${number(s.prompts)} prompts sent.`,
    `Your longest streak lasted ${number(s.longestStreak.days)} days.`,
  ].filter((line): line is string => typeof line === 'string')
}

const modelNames = new Map([
  ['claude-opus', 'Claude Opus'], ['claude-sonnet', 'Claude Sonnet'],
  ['claude-haiku', 'Claude Haiku'], ['claude-fable', 'Claude Fable'],
  ['gpt-astra', 'GPT Astra'], ['gpt-sol', 'GPT Sol'], ['gpt', 'GPT'], ['o', 'OpenAI o-series'],
])

const clockHour = (hour: number) => number(hour).padStart(2, '0')

export const copy = {
  cover: 'Your year with AI', showingUp: 'Showing up', rhythm: 'Your rhythm', eras: 'Your eras',
  built: 'What you built', explored: 'What you explored', bigOne: 'The big one', rapidFire: 'Rapid fire',
  crew: 'Your crew', fuel: 'Fuel', growth: 'How you grew', badges: 'Badges', title: 'Your title',
  summary: 'Your year in review',
  emoji: '✨', model: (family: string) => modelNames.get(family) ?? 'Other', category: 'Other interests', mcp: 'MCP tool',
  era: (i: number) => `Chapter ${number(i + 1)}`,
  localTopics: "Topics counted on this machine's data",
  since: (from: string) => `Transcript data since ${date.format(new Date(from))}`,
  year: (year: number) => new Intl.NumberFormat('en-US', { useGrouping: false }).format(year),
  sessions: (n: number) => `${number(n)} ${n === 1 ? 'session' : 'sessions'}`,
  days: (n: number) => `${number(n)} active ${n === 1 ? 'day' : 'days'}`,
  streak: (n: number) => `${number(n)}-day streak`,
  hours: (n: number) => `About ${number(n)} active hours`,
  peak: ([start, end]: number[]) => `${clockHour(start)}:00–${clockHour(end)}:00`,
  projects: (n: number) => `${number(n)} ${n === 1 ? 'project' : 'projects'}`,
  commits: (n: number) => `${number(n)} ${n === 1 ? 'commit' : 'commits'}`,
  biggest: (d: Stats['biggestDay']) => `${number(d.prompts)} prompts on ${date.format(new Date(d.date))}`,
  session: (minutes: number) => {
    const useHours = Math.round(minutes) >= 60
    const amount = useHours ? Math.round(minutes / 60) : Math.round(minutes)
    const unit = useHours ? 'hour' : 'minute'
    return `You kept one session going for ${number(amount)} ${unit}${amount === 1 ? '' : 's'}.`
  },
  tokens: (n: number) => `${number(n)} tokens`,
  cost: ({ usd, asOf }: Stats['cost']) => {
    const price = new Intl.NumberFormat('en-US', {
      style: 'currency', currency: 'USD', maximumFractionDigits: usd >= 100 ? 0 : 2,
    }).format(usd)
    return `${price} of API compute at list prices as of ${asOf} (lower-bound estimate)`
  },
  growthLine: (s: Stats) => {
    const { early, late } = s.growth.sessionMinutes
    if (!early && !late) {
      const { autonomy, interruptsPerSession } = s.growth
      if (autonomy.early || autonomy.late)
        return `Tool calls per prompt went from ${number(autonomy.early)} to ${number(autonomy.late)}.`
      return `Interruptions per session went from ${number(interruptsPerSession.early)} to ${number(interruptsPerSession.late)}.`
    }
    return `Average session length went from ${number(early)} to ${number(late)} minutes.`
  },
  why: (s: Stats) => `You showed up on ${number(s.activeDays)} days.`,
}
