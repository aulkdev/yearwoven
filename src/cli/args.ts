export const usage = `Usage:
  yearwoven
  yearwoven collect [--year 2026] [--out <file>] [--claude-dir <p>] [--codex-dir <p>] [--git-email <e>]… [--import <zip|json>]… [--no-git]
  yearwoven merge <stats…> [--out <file>]
  yearwoven digest [--profile cli|web] [--out <file>]
  yearwoven apply <enrichment.json> [--stats <file>] [--out <file>]
  yearwoven build [--yearbook <file> | --stats <file>] [--out <dir>] [--open] [--host 127.0.0.1] [--port 4173]`

export class UsageError extends Error {}

const options = {
  collect: ['--year', '--out', '--claude-dir', '--codex-dir', '--git-email', '--import', '--no-git'],
  merge: ['--out'],
  digest: ['--profile', '--out'],
  apply: ['--stats', '--out'],
  build: ['--yearbook', '--stats', '--out', '--open', '--host', '--port'],
}

function isCommand(name: string): name is keyof typeof options {
  return Object.hasOwn(options, name)
}

export function parseArgs(argv: string[]) {
  if (argv.includes('--help') || argv.includes('-h')) return { command: 'help' } as const
  const [command = 'collect', ...args] = argv
  if (!isCommand(command)) throw new UsageError('Unknown command: ' + command)
  const allowed = options[command]
  const files: string[] = []
  const flags = new Map<string, string[]>()
  for (let i = 0; i < args.length; i++) {
    const flag = args[i]
    if (!flag.startsWith('-')) {
      files.push(flag)
      continue
    }
    if (!allowed.includes(flag)) throw new UsageError('Unknown flag: ' + flag)
    if (flags.has(flag) && flag !== '--git-email' && flag !== '--import')
      throw new UsageError('Duplicate flag: ' + flag)
    if (flag === '--no-git' || flag === '--open') {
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
  switch (command) {
    case 'collect': {
      const year = get('--year')
      if (year && !/^[1-9]\d{3}$/.test(year)) throw new UsageError('Expected a four-digit year')
      return {
        command, out, year: year ? Number(year) : new Date().getFullYear(), thenBuild: !argv.length,
        claudeDir: get('--claude-dir'), codexDir: get('--codex-dir'), noGit: flags.has('--no-git'),
        gitEmails: flags.get('--git-email') ?? [], imports: flags.get('--import') ?? [],
      } as const
    }
    case 'merge':
      if (!files.length) throw new UsageError('Expected at least one stats file')
      return { command, out, files } as const
    case 'digest': {
      const profile = get('--profile')
      if (profile && profile !== 'cli' && profile !== 'web') throw new UsageError('Expected profile cli or web')
      return { command, out, profile } as const
    }
    case 'apply':
      if (files.length !== 1) throw new UsageError('Expected one enrichment file')
      return { command, out, enrichment: files[0], stats: get('--stats') } as const
    case 'build': {
      const yearbook = get('--yearbook')
      const stats = get('--stats')
      if (yearbook && stats) throw new UsageError('Choose either --yearbook or --stats')
      const port = get('--port') ?? '4173'
      if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
        throw new UsageError('Expected a port from 1 to 65535')
      return {
        command, out, yearbook, stats, open: flags.has('--open'),
        host: get('--host') ?? '127.0.0.1', port: Number(port),
      } as const
    }
  }
}

export type Args = ReturnType<typeof parseArgs>
