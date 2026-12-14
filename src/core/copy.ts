import type { SourceId, Stats } from './types.js'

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
  if (!s.hours.some(Boolean)) return 'Year in numbers'
  const hour = s.peakHours[0]
  const row = hour < 5 ? 0 : hour < 9 ? 1 : hour < 18 ? 2 : 3
  const col = s.activeDays < 60 ? 0 : s.activeDays < 150 ? 1 : 2
  return titles[row][col] + (s.badges.some(b => b.id === 'bilingual') ? ' (Claude + Codex edition)' : '')
}

export function rapidLines(s: Stats, transcripts: boolean) {
  const months = s.months.filter(Boolean).length
  const lines = [
    { stat: 'thanks', line: s.phrases.thanks && `You said thanks ${number(s.phrases.thanks)} times.` },
    { stat: 'interrupts', line: transcripts && s.interrupts && `${number(s.interrupts)} changes of course.` },
    { stat: 'toolCalls', line: transcripts && s.toolCalls && `${number(s.toolCalls)} tool calls.` },
    { stat: 'prompts', line: s.prompts && `${number(s.prompts)} prompts sent.` },
    { stat: 'sessions', line: s.sessions && `${number(s.sessions)} conversations started.` },
    { stat: 'longestStreak', line: s.longestStreak.days && `${number(s.longestStreak.days)} ${s.longestStreak.days === 1 ? 'day' : 'days'} in a row.` },
    { stat: 'months', line: months && `${months} ${months === 1 ? 'month' : 'months'} with activity.` },
    { stat: 'hours', line: s.hours.some(Boolean) && `You sent prompts in ${s.hours.filter(Boolean).length} of the 24 hours.` },
    { stat: 'commits', line: s.commits.count && copy.commits(s.commits.count) },
    { stat: 'average', line: s.prompts && s.activeDays && `${number(s.prompts / s.activeDays)} prompts per active day.` },
  ]
  return lines.filter((item): item is { stat: string; line: string } => typeof item.line === 'string')
}

export function rapidKicker(stat: string) {
  switch (stat) {
    case 'thanks': return 'Your AI felt very appreciated.'
    case 'interrupts': return 'A little “wait, actually…” goes a long way.'
    case 'toolCalls': return 'Your toolbox got a workout.'
    case 'prompts': return 'That send key earned a holiday.'
    case 'sessions': return 'Every chat started with a blank page.'
    case 'longestStreak': return 'You kept the conversation going.'
    case 'months': return 'One page of the calendar at a time.'
    case 'hours': return 'A little tour of the clock.'
    case 'commits': return 'Little snapshots of work in progress.'
    default: return 'One more detail in the weave.'
  }
}

const moves = new Map([
  ['edit', 'editing files'], ['read', 'reading code'], ['search', 'searching'],
  ['shell', 'running commands'], ['web', 'browsing the web'], ['agent', 'delegating to agents'],
  ['other', 'other tools'], ['MCP tool', 'using connected tools'],
])

const sourceNames = { 'claude-code': 'Claude Code', codex: 'Codex' }

export const modelNames = new Map([
  ['claude-opus', 'Claude Opus'], ['claude-sonnet', 'Claude Sonnet'],
  ['claude-haiku', 'Claude Haiku'], ['claude-fable', 'Claude Fable'],
  ['gpt-astra', 'GPT Astra'], ['gpt-sol', 'GPT Sol'], ['gpt', 'GPT'], ['o', 'OpenAI o-series'],
])

const clockHour = (hour: number) => number(hour).padStart(2, '0')

export const copy = {
  cover: 'Your year with AI', showingUp: 'Showing up', rhythm: 'Your rhythm', eras: 'Your eras',
  built: 'What you built', bigOne: 'The big one', rapidFire: 'Rapid fire',
  crew: 'Your crew', fuel: 'Fuel', growth: 'How you grew', badges: 'Badges', title: 'Your title',
  summary: 'Your year in review',
  yourTop: 'Your busiest times', topMoves: 'Your top moves', topModels: 'Your top models',
  topProjects: 'Your top projects', topTopics: 'Your top topics',
  share: (source: SourceId, share: number) => sourceNames[source] + ' ' + Math.round(share * 100) + '%',
  moveLabel: (category: string) => moves.get(category) ?? 'other tools',
  months: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
  weekdays: 'Sun Mon Tue Wed Thu Fri Sat'.split(' '),
  hour: (h: number) => clockHour(h) + ':00',
  emoji: '✨', model: (family: string) => modelNames.get(family) ?? 'Other', category: 'Other interests', mcp: 'MCP tool',
  era: (i: number) => `Chapter ${number(i + 1)}`,
  localTopics: "Topics counted on this machine's data",
  coverage: (from: string, to: string, claude: boolean) =>
    `Detailed data: ${date.format(new Date(from))} – ${date.format(new Date(to))}` +
    (claude ? ' (Claude Code keeps 30 days)' : ''),
  projectCoverage: 'Project costs only cover detailed transcripts (Claude Code keeps 30 days by default)',
  projectEstimate: '≈ includes estimates from daily usage',
  year: (year: number) => new Intl.NumberFormat('en-US', { useGrouping: false }).format(year),
  sessions: (n: number) => `${number(n)} ${n === 1 ? 'session' : 'sessions'}`,
  days: (n: number) => `${number(n)} active ${n === 1 ? 'day' : 'days'}`,
  streak: (n: number) => `${number(n)}-day streak`,
  hours: (n: number) => n < .5 ? 'Under an hour' : `About ${number(Math.round(n))} ${Math.round(n) === 1 ? 'hour' : 'hours'}`,
  peak: ([start, end]: number[]) => `${clockHour(start)}:00–${clockHour(end)}:00`,
  move: (category: string, count: number) =>
    `Most-used move: ${moves.get(category) ?? 'other tools'} · ${number(count)} ${count === 1 ? 'time' : 'times'}`,
  projects: (n: number) => `${number(n)} ${n === 1 ? 'project' : 'projects'}`,
  commits: (n: number) => `${number(n)} ${n === 1 ? 'commit' : 'commits'}`,
  biggest: (d: Stats['biggestDay']) => {
    const when = date.format(new Date(d.date))
    const prompts = number(d.prompts) + (d.prompts === 1 ? ' prompt' : ' prompts')
    return when === 'Jan 1' ? `You opened the year with ${prompts} on Jan 1` : `${prompts} on ${when}`
  },
  session: (minutes: number, lowerBound = false) => {
    const total = Math.round(minutes)
    const h = Math.floor(total / 60), m = total % 60
    const parts = [h && number(h) + (h === 1 ? ' hour' : ' hours'), m && number(m) + (m === 1 ? ' minute' : ' minutes')]
    return `Your longest session: ${lowerBound && total ? 'at least ' : ''}${parts.filter(Boolean).join(' ') || 'under a minute'}.`
  },
  tokens: (n: number) => `${number(n)} tokens`,
  cost: ({ usd }: Stats['cost']): string => `≈ ${copy.price(usd)} of compute at API list prices`,
  price: (usd: number) => {
    const price = new Intl.NumberFormat('en-US', {
      style: 'currency', currency: 'USD', maximumFractionDigits: usd >= 100 ? 0 : 2,
    }).format(usd)
    return price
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
  why: (s: Stats): string => s.hours.some(Boolean)
    ? `Your busiest stretch was ${copy.peak(s.peakHours)}.`
    : `You showed up on ${number(s.activeDays)} days.`,
}

export function personaParts(text: string) {
  const [persona, edition] = text.split(/ (?=\(Claude \+ Codex edition\)$)/)
  return { persona, edition: edition?.slice(1, -1) }
}

// An empty result goes through the same recorded fallback as a rejected public string.
export function interpolate(line: string, values: Map<string, number>, stat?: string) {
  if (/\p{N}/u.test(line)) return ''
  let used = false
  let valid = true
  const text = line.replace(/\{([^{}]+)\}/g, (_, key: string) => {
    const name = key === 'stat' && stat ? stat : key
    const value = values.get(name)
    if (value === undefined || (stat !== undefined && stat !== name)) {
      valid = false
      return ''
    }
    used = true
    return number(value)
  })
  return valid && (stat === undefined || used) && !/[{}]/.test(text) ? text : ''
}
