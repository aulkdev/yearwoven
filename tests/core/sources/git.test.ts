import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { digest } from '../../../src/cli/digest.js'
import * as gitSource from '../../../src/core/sources/git.js'
import { gitEvents } from '../../../src/core/sources/git.js'
import { StatsBuilder } from '../../../src/core/stats-builder.js'
import * as statValues from '../../../src/core/stat-values.js'
import type { ActivityEvent } from '../../../src/core/types.js'

const run = promisify(execFile)
const email = 'dev+git@example.com'
const date = '2026-06-01T12:00:00Z'
let home: string
let repo: string

async function git(args: string[], author = email, authored = date, committed = authored) {
  const { stdout } = await run('git', [
    '-C', repo, '-c', 'user.name=Developer', '-c', 'user.email=' + author, ...args,
  ], { env: { ...process.env, GIT_AUTHOR_DATE: authored, GIT_COMMITTER_DATE: committed } })
  return stdout.trim()
}

beforeEach(async () => {
  for (const key of Object.keys(process.env)) if (key.startsWith('GIT_')) vi.stubEnv(key, undefined)
  home = await realpath(await mkdtemp(join(tmpdir(), 'yearwoven-')))
  vi.stubEnv('GIT_CONFIG_GLOBAL', join(home, 'gitconfig'))
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1')
  repo = join(home, 'sample repo')
  await mkdir(repo)
  await git(['init', '-b', 'main'])
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await rm(home, { recursive: true, force: true })
})

async function commit(content: string, author = email, authored = date, committed = authored) {
  await writeFile(join(repo, 'file'), content)
  await git(['add', '.'])
  await git(['commit', '-m', 'change'], author, authored, committed)
  return (await git(['rev-parse', 'HEAD'])).slice(0, 12)
}

async function collect(cwds = [repo], emails = [email], timeZone = 'UTC', logMaxBuffer?: number) {
  const builder = new StatsBuilder(2026, timeZone)
  const events: ActivityEvent[] = []
  for await (const event of gitEvents(cwds, emails, {
    year: 2026, logMaxBuffer, labels: new Map([[repo, 'shared']]),
    onWarn: m => builder.warn(m),
  })) {
    events.push(event)
    builder.add(event)
  }
  return { events, raw: builder.result() }
}

it('counts only commits by the given emails within the year', async () => {
  await git(['config', '--global', 'user.email', 'default@example.com'])
  await commit('old', email, '2025-03-01T00:00:00Z')
  await commit('other', 'otherdev+git@example.com')
  const first = await commit('one\ntwo\n', 'default@example.com')
  const second = await commit('one\n', email, date, '2026-07-01T12:00:00Z')
  await commit('future', email, '2027-03-01T00:00:00Z')
  const { events, raw } = await collect()
  expect(events.map(e => e.commit)).toEqual([
    { key: second, added: 0, deleted: 1 }, { key: first, added: 2, deleted: 1 },
  ])
  expect(events[0]).toMatchObject({
    kind: 'commit', sessionKey: 'git:' + second, project: 'shared', ts: Date.parse(date),
  })
  expect(raw.sessions).toEqual({})
  expect(raw.days).toEqual({})
  expect(raw.projects.shared.commitKeys).toEqual([second, first])
})

it('counts a June 2026 commit even when recommitted in June 2027', async () => {
  const key = await commit('one', email, date, '2027-06-01T12:00:00Z')
  const { events, raw } = await collect()
  expect(events.map(e => e.ts)).toEqual([Date.parse(date)])
  expect(raw.projects.shared.commitKeys).toEqual([key])
})

it('reports oversized logs separately from missing locations', async () => {
  await commit('one')
  const { events, raw } = await collect([repo, join(home, 'missing')], [email], 'UTC', 8)
  expect(raw.warnings.sort()).toEqual(['1 repo skipped: git output too large', 'Skipped Git locations: 1'])
  expect(events).toEqual([])
})

it('same repo reached from two cwds counted once', async () => {
  const nested = join(repo, 'nested')
  await mkdir(nested)
  await commit('one')
  expect((await collect([nested, repo])).events).toHaveLength(1)
})

it('missing cwd or non-repo skipped with no warning spam (one summary warning)', async () => {
  await commit('one')
  const { events, raw } = await collect([join(home, 'missing'), home, repo])
  expect(events).toHaveLength(1)
  expect(raw.warnings).toHaveLength(1)
  expect(raw.warnings[0]).toContain('2')
  expect(raw.warnings[0]).not.toContain(home)
})

it('merge commits excluded from line counts', async () => {
  await commit('base')
  await git(['switch', '-c', 'topic'])
  await commit('base\nnext')
  await git(['switch', 'main'])
  await git(['merge', '--no-ff', 'topic', '-m', 'merge'])
  const { events, raw } = await collect()
  expect(events).toHaveLength(2)
  expect(raw.projects.shared).toMatchObject({ added: 3, deleted: 1 })
})

it('counts binary files as zero lines', async () => {
  await writeFile(join(repo, 'binary'), Buffer.from([0, 1]))
  const key = await commit('text')
  expect((await collect()).events[0].commit).toEqual({ key, added: 1, deleted: 0 })
})

it('leaves the local year boundary to StatsBuilder', async () => {
  const key = await commit('one', email, '2025-12-31T23:30:00Z')
  await commit('two', email, '2027-01-01T00:30:00Z')
  const { events, raw } = await collect([repo], [email], 'Asia/Tokyo')
  expect(events).toHaveLength(2)
  expect(raw.projects.shared.commitKeys).toEqual([key])
})

it('never collects every author when no email is configured', async () => {
  await commit('one')
  expect((await collect([repo], [])).events).toEqual([])
})

it('warns once when git is missing', async () => {
  vi.stubEnv('PATH', home)
  const { events, raw } = await collect([repo, home])
  expect(events).toEqual([])
  expect(raw.warnings).toHaveLength(1)
  expect(raw.warnings[0]).toMatch(/git.*unavailable/i)
})

it('emits each commit once across linked worktrees and includes unvisited local branches', async () => {
  const base = await commit('base')
  const left = join(home, 'left'), right = join(home, 'right')
  await git(['worktree', 'add', '-b', 'left', left])
  await git(['worktree', 'add', '-b', 'right', right])
  await git(['switch', '-c', 'unvisited'])
  const branchOnly = await commit('topic')
  await git(['switch', 'main'])
  const { events } = await collect([left, right])
  expect(events.map(e => e.commit?.key).sort()).toEqual([base, branchOnly].sort())
  expect(events.map(e => e.project)).toEqual(['shared', 'shared'])
})

it('uses the first worktree to label a repository with a separate Git directory', async () => {
  await commit('base')
  const bare = join(home, 'archive.git')
  await git(['clone', '--bare', repo, bare])
  const first = join(home, 'first'), second = join(home, 'second')
  await git(['--git-dir', bare, 'worktree', 'add', '-b', 'one', first])
  await git(['--git-dir', bare, 'worktree', 'add', '-b', 'two', second])
  expect((await collect([first, second])).events.map(e => e.project)).toEqual(['first'])
  expect((await collect([bare])).events.map(e => e.project)).toEqual(['archive.git'])
})

it('counts local commits without fetching blobs from a promisor remote', async () => {
  await git(['config', 'uploadpack.allowFilter', 'true'])
  await commit('one')
  await commit('two')
  const clone = join(home, 'partial')
  await git(['clone', '--filter=blob:none', 'file://' + repo, clone])
  const trace = join(home, 'trace')
  vi.stubEnv('GIT_TRACE', trace)
  const { events, raw } = await collect([clone])
  expect.soft(await readFile(trace, 'utf8')).not.toMatch(/\bgit fetch\b|--numstat/)
  expect(events).toHaveLength(2)
  expect(events.map(e => e.commit?.added)).toEqual([0, 0])
  expect(raw.warnings).toEqual([expect.stringMatching(/partial clone/i)])
})

it('counts the per-repository email even when global email is unset', async () => {
  await git(['config', 'user.email', email])
  await commit('one')
  expect((await collect([repo], [])).events).toHaveLength(1)
})

it('counts branch commits when worktree listing fails', async () => {
  const branch = await commit('branch')
  await git(['switch', '--detach'])
  await commit('detached')
  await writeFile(join(home, 'git'), `#!/bin/sh
case " $* " in
  *" worktree list "*) exit 129 ;;
esac
PATH="$REAL_GIT_PATH" exec git "$@"
`, { mode: 0o755 })
  vi.stubEnv('REAL_GIT_PATH', process.env.PATH)
  vi.stubEnv('PATH', home)
  const { events, raw } = await collect()
  expect(events.map(e => e.commit?.key)).toEqual([branch])
  expect(raw.warnings).toEqual([])
})

it('includes detached commits in the main and linked worktrees exactly once', async () => {
  const base = await commit('base')
  const main = repo
  const linked = join(home, 'linked')
  await git(['worktree', 'add', '--detach', linked])
  await git(['switch', '--detach'])
  const first = await commit('main detached')
  repo = linked
  const second = await commit('linked detached')
  const { events } = await collect([main, linked])
  expect(events.map(e => e.commit?.key).sort()).toEqual([base, first, second].sort())
})

async function digestPrompts(cwds: string[], display: string) {
  await writeFile(join(home, 'history.jsonl'), cwds.map((project, i) => JSON.stringify({
    project, sessionId: String(i), timestamp: date, display,
  })).join('\n'))
  const out = join(home, 'digest.json')
  await digest({ command: 'digest', year: 2026, noGit: false, claudeDir: home, codexDir: home, out })
  return readFile(out, 'utf8')
}

it('scrubs conditional and worktree identities across linked checkouts', async () => {
  await commit('base')
  const left = join(home, 'left'), right = join(home, 'right')
  await git(['worktree', 'add', '-b', 'left', left])
  await git(['worktree', 'add', '-b', 'right', right])
  await git(['config', 'extensions.worktreeConfig', 'true'])
  await git(['-C', left, 'config', '--worktree', 'user.name', 'Left Finch'])
  await writeFile(join(home, 'included'), '[user]\n name = Right Wren\n')
  await git(['config', 'includeIf.gitdir:**/worktrees/right.path', join(home, 'included')])
  const json = await digestPrompts([left, right], 'Review this with Left Finch and Right Wren')
  expect(json).not.toMatch(/Left Finch|Right Wren/)
  expect(json).toContain('Review this with «redacted» and «redacted»')
})

it('checks main and linked identities with linked-only history', async () => {
  await commit('base')
  const linked = join(home, 'linked')
  await git(['worktree', 'add', '-b', 'linked', linked])
  await git(['config', 'extensions.worktreeConfig', 'true'])
  await git(['config', '--worktree', 'user.name', 'Primary Finch'])
  await git(['-C', linked, 'config', '--worktree', 'user.name', 'Linked Wren'])
  const nested = join(linked, 'src/sub')
  await mkdir(nested, { recursive: true })
  const prompt = 'Review with Primary Finch and Linked Wren today'
  const json = await digestPrompts([nested], prompt)
  expect.soft(json).not.toMatch(/Primary Finch|Linked Wren/)
  expect.soft(json).toContain('Review with «redacted» and «redacted» today')

  await rm(join(home, 'digest.json'))
  await writeFile(join(repo, '.git/config.worktree'), '[broken\n')
  await expect(digestPrompts([nested], prompt)).rejects.toThrow('Could not read Git identities for redaction')
  await expect(readFile(join(home, 'digest.json'))).rejects.toMatchObject({ code: 'ENOENT' })
})

it('aborts digest discovery on a broken repository config below a nested cwd', async () => {
  const nested = join(repo, 'src')
  await mkdir(nested)
  await writeFile(join(repo, '.git', 'config'), '[user]\n name = Hidden Wren\n[broken\n')
  await expect(digestPrompts([nested], 'Review this with Hidden Wren'))
    .rejects.toThrow(/^Could not read Git identities for redaction$/)
  await expect(readFile(join(home, 'digest.json'))).rejects.toMatchObject({ code: 'ENOENT' })
})

it('digest gives Git no chat coverage callback', async () => {
  const spy = vi.spyOn(gitSource, 'gitEvents')
  try {
    await digest({ command: 'digest', year: 2026, noGit: false, claudeDir: home, codexDir: home, out: join(home, 'digest.json') })
    expect(spy.mock.calls[0][2]).not.toHaveProperty('onCoverage')
  } finally {
    spy.mockRestore()
  }
})

it('digest counts a Git-only day without setting chat coverage', async () => {
  await git(['config', 'user.email', email])
  await commit('branch')
  // An earlier year supplies the repository path but no chat activity this year.
  await writeFile(join(home, 'history.jsonl'), JSON.stringify({
    project: repo, sessionId: 'old', timestamp: '2025-03-01T12:00:00Z', display: 'old prompt',
  }))
  // The digest stores available stat keys, so inspect the stats used to select them.
  const values = vi.spyOn(statValues, 'statValues')
  try {
    await digest({ command: 'digest', year: 2026, noGit: false, claudeDir: home, codexDir: home, out: join(home, 'digest.json') })
    const [stats] = values.mock.calls[0]
    expect(stats.commits.count).toBe(1)
    expect(stats.coverage).toEqual({})
  } finally {
    values.mockRestore()
  }
})

it('keeps filtered branch history when a listed detached tip is unavailable', async () => {
  const branch = await commit('branch')
  await commit('other', 'other@example.com')
  const linked = join(home, 'linked')
  await git(['worktree', 'add', '--detach', linked])
  const missing = 'f'.repeat(40)
  await writeFile(join(repo, '.git', 'worktrees', 'linked', 'HEAD'), missing + '\n')
  expect(await git(['worktree', 'list', '--porcelain', '-z'])).toContain('HEAD ' + missing + '\0detached')
  const { events, raw } = await collect()
  expect.soft(events.map(e => e.commit)).toEqual([{ key: branch, added: 1, deleted: 0 }])
  expect(raw.warnings).toEqual(['Detached history omitted for repos: 1'])
})
