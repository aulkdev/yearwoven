export const usage = `Usage:
  yearwoven  (collect, then build --open)
  yearwoven collect [--year 2026] [--out <file>] [--claude-dir <p>] [--codex-dir <p>] [--git-email <e>]… [--no-git]
  yearwoven merge [--year 2026] <stats… | digests…> [--out <file>]
  yearwoven digest [--no-git] [--profile cli] [--out <file>] [--year 2026] [--claude-dir <p>] [--codex-dir <p>]
  yearwoven apply [--year 2026] <enrichment.json> [--show-terms] [--stats <file>]… [--out <yearbook.json>] [--claude-dir <p>] [--codex-dir <p>]
  yearwoven build [--year 2026] [--yearbook <file> | --stats <file>[,<file>…]…] [--out <dir>] [--public [--no-cost]] [--open] [--host 127.0.0.1] [--port 4173]
    Repeat --stats or separate files with commas. Defaults to this year's collect file (previous year in January).
    Use --public to omit Reveal data for hosting. Review the page before publishing.
    Add --no-cost to leave prices and the Show cost switch out of the hosted page.
    Writes ./yearwoven-out/index.html by default. Use --open to serve the folder and open a browser.`

export class UsageError extends Error {}

export const buildDefaults = { host: '127.0.0.1', port: 4173 }

const options = {
  collect: ['--year', '--out', '--claude-dir', '--codex-dir', '--git-email', '--no-git'],
  merge: ['--year', '--out'],
  digest: ['--no-git', '--profile', '--out', '--year', '--claude-dir', '--codex-dir'],
  apply: ['--year', '--show-terms', '--stats', '--out', '--claude-dir', '--codex-dir'],
  build: ['--year', '--yearbook', '--stats', '--out', '--public', '--no-cost', '--open', '--host', '--port'],
}

function isCommand(name: string): name is keyof typeof options {
  return Object.hasOwn(options, name)
}

export function defaultYear(now = new Date()) {
  if (now.getMonth() !== 0) return now.getFullYear()
  const year = now.getFullYear() - 1
  console.error('January default: using the previous year (' + year + '). Override with --year.')
  return year
}

export function parseArgs(argv: string[]) {
  const [command = 'collect', ...args] = argv
  if (command === '--help' || command === '-h') return { command: 'help' } as const
  if (!isCommand(command)) throw new UsageError('Unknown command: ' + command)
  const allowed = options[command]
  const files: string[] = []
  const flags = new Map<string, string[]>()
  for (let i = 0; i < args.length; i++) {
    const flag = args[i]
    if (flag === '--help' || flag === '-h') return { command: 'help' } as const
    if (!flag.startsWith('-')) {
      files.push(flag)
      continue
    }
    if (!allowed.includes(flag)) throw new UsageError('Unknown flag: ' + flag)
    if (flags.has(flag) && flag !== '--git-email' && flag !== '--stats')
      throw new UsageError('Duplicate flag: ' + flag)
    if (flag === '--no-git' || flag === '--open' || flag === '--public' || flag === '--no-cost' || flag === '--show-terms') {
      flags.set(flag, [])
      continue
    }
    const value = args[++i]
    if (!value || value.startsWith('-')) throw new UsageError('Missing value for ' + flag)
    flags.set(flag, [...(flags.get(flag) ?? []), value])
  }

  if (command !== 'merge' && command !== 'apply' && files.length)
    throw new UsageError('Unexpected file for ' + command)
  const get = (flag: string) => flags.get(flag)?.[0]
  const out = get('--out')
  const year = get('--year')
  if (year && !/^[1-9]\d{3}$/.test(year)) throw new UsageError('Expected a four-digit year')
  const sources = {
    claudeDir: get('--claude-dir'), codexDir: get('--codex-dir'),
  }
  const requested = year ? Number(year) : undefined
  const stats = (flags.get('--stats') ?? []).flatMap(value => value.split(','))
  if (stats.includes('')) throw new UsageError('Expected a file for --stats')
  switch (command) {
    case 'collect': {
      return {
        command, out, ...sources, year: requested ?? defaultYear(), thenBuild: !argv.length, noGit: flags.has('--no-git'),
        gitEmails: flags.get('--git-email') ?? [],
      } as const
    }
    case 'merge':
      if (!files.length) throw new UsageError('Expected at least one stats or digest file')
      return { command, year: requested, out, files } as const
    case 'digest':
      if (flags.has('--profile') && get('--profile') !== 'cli') throw new UsageError('Expected profile cli')
      return { command, out, ...sources, year: requested ?? defaultYear(), noGit: flags.has('--no-git') } as const
    case 'apply':
      if (files.length !== 1) throw new UsageError('Expected one enrichment file')
      return {
        command, year: requested, out, showTerms: flags.has('--show-terms'), enrichment: files[0],
        stats, ...sources,
      } as const
    case 'build': {
      if (flags.has('--no-cost') && !flags.has('--public')) throw new UsageError('--no-cost requires --public')
      const yearbook = get('--yearbook')
      if (yearbook && stats.length) throw new UsageError('Choose either --yearbook or --stats')
      const port = get('--port') ?? String(buildDefaults.port)
      if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
        throw new UsageError('Expected a port from 1 to 65535')
      return {
        command, year: requested, out, yearbook, stats, open: flags.has('--open'),
        ...(flags.has('--no-cost') && { noCost: true }),
        ...(flags.has('--public') && { publicOnly: true }),
        host: get('--host') ?? buildDefaults.host, port: Number(port),
      } as const
    }
  }
}

export type Args = ReturnType<typeof parseArgs>
