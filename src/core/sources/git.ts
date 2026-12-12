import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { promisify } from 'node:util'
import { projectLabel } from '../project-label.js'
import type { ActivityEvent } from '../types.js'
import type { SourceOpts } from './claude-code.js'

const run = promisify(execFile)

async function git(...args: string[]) {
  const { stdout } = await run('git', args, { maxBuffer: 64 * 1024 * 1024 })
  return stdout.replace(/\r?\n$/, '')
}

function* commits(log: string, project: string): Generator<ActivityEvent> {
  let event: ActivityEvent | undefined
  for (const line of log.split('\n')) {
    const header = /^([a-f0-9]{40,64})\t(\d+)$/.exec(line)
    if (header) {
      if (event) yield event
      const key = header[1].slice(0, 12)
      // SourceId only names chat providers. StatsBuilder ignores source for commits.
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

export async function* gitEvents(
  cwds: string[], emails: string[], opts: SourceOpts,
): AsyncGenerator<ActivityEvent> {
  if (!cwds.length) return
  const authors = new Set(emails.map(email => email.trim()).filter(Boolean))
  try {
    const email = (await git('config', '--global', 'user.email')).trim()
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

  // Git bounds by committer time. StatsBuilder checks the local year of author time.
  const args = [
    'log', '--no-merges', '--since=' + (opts.year - 1) + '-12-31T00:00:00Z',
    '--until=' + (opts.year + 1) + '-01-02T00:00:00Z',
    '--fixed-strings', ...Array.from(authors, email => '--author=<' + email + '>'),
    '--pretty=%H%x09%at', '--numstat',
  ]
  const seen = new Set<string>()
  let skipped = 0
  for (const cwd of new Set(cwds)) {
    let root: string
    let log: string
    try {
      root = await git('-C', cwd, 'rev-parse', '--show-toplevel')
      if (seen.has(root)) continue
      seen.add(root)
      log = await git('-C', root, ...args)
    } catch {
      // Summarize failures without exposing paths or Git diagnostics.
      skipped++
      continue
    }
    yield* commits(log, projectLabel(root, homedir(), opts.labels))
  }
  if (skipped) opts.onWarn('Skipped Git locations: ' + skipped)
}
