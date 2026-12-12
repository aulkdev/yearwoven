import { execFile } from 'node:child_process'
import { realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { projectLabel } from '../project-label.js'
import type { ActivityEvent } from '../types.js'
import type { SourceOpts } from './claude-code.js'

const run = promisify(execFile)

async function git(args: string[], maxBuffer = 64 * 1024 * 1024) {
  const { stdout } = await run('git', args, { maxBuffer })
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

export async function resolveProjectRoots(cwds: string[], labels: Map<string, string>) {
  const repos = new Map<string, string>()
  let skipped = 0
  for (const cwd of new Set(cwds.map(path => resolve(path)))) {
    try {
      const revParse = (flag: string) => git(['-C', cwd, 'rev-parse', '--path-format=absolute', flag])
      const common = await realpath(await revParse('--git-common-dir'))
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
    } catch {
      // Deleted and non-repository locations keep their ordinary labels. Report only the count.
      skipped++
    }
  }
  return { repos, skipped }
}

type ProjectRoots = Awaited<ReturnType<typeof resolveProjectRoots>>

export async function* gitEvents(
  locations: string[] | ProjectRoots, emails: string[], opts: SourceOpts & { logMaxBuffer?: number },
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
  if (!authors.size) {
    opts.onWarn('No Git email configured, skipping commits')
    return
  }

  // Git filters committer dates, so leave the upper bound open for later rebases.
  // Pad author time by a day for StatsBuilder's local-year check.
  const start = Date.UTC(opts.year - 1, 11, 31)
  const end = Date.UTC(opts.year + 1, 0, 2)
  const args = [
    'log', '--branches', '--no-merges', '--since=' + (opts.year - 1) + '-01-01T00:00:00Z',
    '--fixed-strings', ...Array.from(authors, email => '--author=<' + email + '>'),
    '--pretty=%H%x09%at', '--numstat',
  ]
  let skipped = roots.skipped
  let oversized = 0
  for (const [common, label] of roots.repos) {
    let log: string
    try {
      log = await git(['--git-dir', common, ...args], opts.logMaxBuffer)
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
  if (oversized) opts.onWarn(oversized + ' repos skipped: git output too large')
  if (skipped) opts.onWarn('Skipped Git locations: ' + skipped)
}
