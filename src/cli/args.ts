export const usage = `Usage:
  yearwoven  (collect, then build --open)
  yearwoven collect [--year 2026] [--out <file>] [--claude-dir <p>] [--codex-dir <p>] [--git-email <e>]… [--import <zip|json>]… [--no-git]
  yearwoven merge <stats… | digests…> [--out <file>]
  yearwoven digest [--profile cli|web] [--out <file>] [--year 2026] [--claude-dir <p>] [--codex-dir <p>] [--import <zip|json>]…
  yearwoven apply <enrichment.json> [--stats <file>]… [--out <yearbook.json>] [--claude-dir <p>] [--codex-dir <p>] [--import <zip|json>]…
  yearwoven build [--yearbook <file> | --stats <file>[,<file>…]…] [--out <dir>] [--open] [--host 127.0.0.1] [--port 4173]
    Repeat --stats or separate files with commas. Defaults to this year's collect file.
    Writes ./yearwoven-out/index.html by default. Use --open to serve the folder and open a browser.`

export class UsageError extends Error {}

export const buildDefaults = { host: '127.0.0.1', port: 4173 }

const options = {
  collect: ['--year', '--out', '--claude-dir', '--codex-dir', '--git-email', '--import', '--no-git'],
  merge: ['--out'],
  digest: ['--profile', '--out', '--year', '--claude-dir', '--codex-dir', '--import'],
  apply: ['--stats', '--out', '--claude-dir', '--codex-dir', '--import'],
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
    if (flags.has(flag) && flag !== '--git-email' && flag !== '--import' && flag !== '--stats')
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
  const year = get('--year')
  if (year && !/^[1-9]\d{3}$/.test(year)) throw new UsageError('Expected a four-digit year')
  const imports = flags.get('--import') ?? []
  const sources = {
    year: year ? Number(year) : new Date().getFullYear(),
    claudeDir: get('--claude-dir'), codexDir: get('--codex-dir'),
  }
  const stats = (flags.get('--stats') ?? []).flatMap(value => value.split(','))
  if (stats.includes('')) throw new UsageError('Expected a file for --stats')
  switch (command) {
    case 'collect': {
      return {
        command, out, ...sources, thenBuild: !argv.length, noGit: flags.has('--no-git'),
        gitEmails: flags.get('--git-email') ?? [], imports,
      } as const
    }
    case 'merge':
      if (!files.length) throw new UsageError('Expected at least one stats or digest file')
      return { command, out, files } as const
    case 'digest': {
      const profile = get('--profile') ?? 'cli'
      if (profile !== 'cli' && profile !== 'web') throw new UsageError('Expected profile cli or web')
      return { command, out, ...sources, profile, imports } as const
    }
    case 'apply':
      if (files.length !== 1) throw new UsageError('Expected one enrichment file')
      return { command, out, enrichment: files[0], stats, imports, claudeDir: sources.claudeDir, codexDir: sources.codexDir } as const
    case 'build': {
      const yearbook = get('--yearbook')
      if (yearbook && stats.length) throw new UsageError('Choose either --yearbook or --stats')
      const port = get('--port') ?? String(buildDefaults.port)
      if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
        throw new UsageError('Expected a port from 1 to 65535')
      return {
        command, out, yearbook, stats, open: flags.has('--open'),
        host: get('--host') ?? buildDefaults.host, port: Number(port),
      } as const
    }
  }
}

export type Args = ReturnType<typeof parseArgs>
