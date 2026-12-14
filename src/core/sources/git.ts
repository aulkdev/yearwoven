import { execFile } from 'node:child_process'
import { realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { projectLabel } from '../project-label.js'
import type { ActivityEvent } from '../types.js'
import type { SourceOpts } from './claude-code.js'

const run = promisify(execFile)

export async function git(args: string[], maxBuffer = 64 * 1024 * 1024) {
  const { stdout } = await run('git', ['-c', 'fetch.negotiationAlgorithm=noop', ...args], {
    maxBuffer,
    // Empty transport allowlist also covers Git versions predating GIT_NO_LAZY_FETCH.
    env: { ...process.env, LC_ALL: 'C', GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' },
  })
  return stdout.replace(/\r?\n$/, '')
}

function* commits(log: string, project: string): Generator<ActivityEvent> {
  let event: ActivityEvent | undefined
  for (const line of log.split('\n')) {
    const header = /^([a-f0-9]{40,64})\t(\d+)$/.exec(line)
    if (header) {
      if (event) yield event
      const key = header[1].slice(0, 12)
      // SourceId only names chat providers. StatsBuilder.add() routes kind === 'commit' before per-source accounting.
      event = {
        source: 'claude-code', kind: 'commit', sessionKey: 'git:' + key,
        ts: Number(header[2]) * 1000, project, commit: { key, added: 0, deleted: 0 },
      }
      continue
    }
    // Binary files have dashes in both columns and contribute no lines.
    const counts = /^(\d+)\t(\d+)\t/.exec(line)
    if (counts && event?.commit) {
      event.commit.added += Number(counts[1])
      event.commit.deleted += Number(counts[2])
    }
  }
  if (event) yield event
}

// Only the first discovery call can establish that a location is absent.
// Use Git's C locale above and never expose its diagnostics to the caller.
function absentLocation(error: unknown) {
  if (!(error instanceof Error) || !('stderr' in error) || typeof error.stderr !== 'string') return false
  return error.stderr.startsWith('fatal: not a git repository (or any ')
    || /^fatal: cannot change to .*: (No such file or directory|Not a directory)\n$/.test(error.stderr)
}

export async function resolveProjectRoots(cwds: string[], labels: Map<string, string>, requireIdentities = false) {
  const gitDirs = new Set<string>()
  const repos = new Map<string, string>()
  let skipped = 0
  for (const cwd of new Set(cwds.map(path => resolve(path)))) {
    let known = false
    try {
      const revParse = (flag: string) => git(['-C', cwd, 'rev-parse', '--path-format=absolute', flag])
      const commonDir = await revParse('--git-common-dir')
      known = true
      const common = await realpath(commonDir)
      if (requireIdentities) {
        // Linked-only history still needs the main worktree's effective config.
        gitDirs.add(common)
        gitDirs.add(await revParse('--absolute-git-dir'))
      }
      let label = repos.get(common)
      if (!label) {
        let root = dirname(common)
        if (basename(common) !== '.git') {
          root = await revParse('--is-bare-repository') === 'true' ? common : await revParse('--show-toplevel')
        }
        label = projectLabel(root, homedir(), labels)
        repos.set(common, label)
      }
      labels.set(cwd, label)
    } catch (error) {
      if (requireIdentities && (known || !absentLocation(error)))
        throw new Error('Could not read Git identities for redaction')
      // Deleted and non-repository locations keep their ordinary labels. Report only the count.
      skipped++
    }
  }
  return { repos, gitDirs, skipped }
}

type ProjectRoots = Awaited<ReturnType<typeof resolveProjectRoots>>

export async function* gitEvents(
  locations: string[] | ProjectRoots, emails: string[], opts: Pick<SourceOpts, 'year' | 'labels' | 'onWarn'> & { logMaxBuffer?: number },
): AsyncGenerator<ActivityEvent> {
  const roots = Array.isArray(locations) ? await resolveProjectRoots(locations, opts.labels) : locations
  if (!roots.repos.size && !roots.skipped) return
  const authors = new Set(emails.map(email => email.trim()).filter(Boolean))
  try {
    const email = (await git(['config', '--global', 'user.email'])).trim()
    if (email) authors.add(email)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      opts.onWarn('Git unavailable, skipping commits')
      return
    }
    // Unset global email is common. Explicit addresses can still be used.
  }
  // Git filters committer dates, so leave the upper bound open for later rebases.
  // Pad author time by a day for StatsBuilder's local-year check.
  const start = Date.UTC(opts.year - 1, 11, 31)
  const end = Date.UTC(opts.year + 1, 0, 2)
  const args = [
    'log', '--branches', '--no-merges', '--since=' + (opts.year - 1) + '-01-01T00:00:00Z',
    '--fixed-strings', '--pretty=%H%x09%at',
  ]
  let skipped = roots.skipped
  let oversized = 0, partial = 0, branchesOnly = 0
  let configured = authors.size > 0
  for (const [common, label] of roots.repos) {
    let log: string
    try {
      const dir = ['--git-dir', common]
      async function config(...query: string[]) {
        try {
          return await git([...dir, 'config', ...query])
        } catch (error) {
          if (error instanceof Error && 'code' in error && error.code === 1) return ''
          throw error
        }
      }
      const local = new Set(authors)
      const email = (await config('user.email')).trim()
      if (email) local.add(email)
      if (!local.size) { skipped++; continue }
      configured = true
      const promisor = await config('--name-only', '--get-regexp', '^(remote\\..*\\.promisor|extensions\\.partialclone)$')
      // --branches misses detached tips, including those in linked worktrees.
      let trees = ''
      try {
        trees = await git([...dir, 'worktree', 'list', '--porcelain', '-z'])
      } catch {
        // Older Git lacks -z. Detached tips are optional, so keep scanning branches quietly.
      }
      const detached = [...trees.matchAll(/\0HEAD ([a-f0-9]{40,64})\0detached\0/g)].map(m => m[1])
      const walk = (tips: string[]) => git([...dir, ...args, ...Array.from(local, e => '--author=<' + e + '>'),
        ...(promisor ? [] : ['--numstat']), ...tips, '--'], opts.logMaxBuffer)
      try {
        log = await walk(detached)
      } catch (error) {
        if (!detached.length) throw error
        log = await walk([])
        branchesOnly++
      }
      if (promisor) partial++
    } catch (error) {
      // Summarize failures without exposing paths or Git diagnostics.
      if ((error as NodeJS.ErrnoException).code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') oversized++
      else skipped++
      continue
    }
    for (const event of commits(log, label)) {
      if (event.ts >= start && event.ts < end) yield event
    }
  }
  if (!configured) {
    opts.onWarn('No Git email configured, skipping commits')
    return
  }
  if (branchesOnly) opts.onWarn('Detached history omitted for repos: ' + branchesOnly)
  if (partial) opts.onWarn('Line counts omitted for partial clones: ' + partial)
  if (oversized) opts.onWarn(`${oversized} ${oversized === 1 ? 'repo' : 'repos'} skipped: git output too large`)
  if (skipped) opts.onWarn('Skipped Git locations: ' + skipped)
}
