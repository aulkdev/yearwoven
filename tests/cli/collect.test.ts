import { execFileSync, spawnSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { build } from 'esbuild'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { makeClaudeCodeFixture } from '../../fixtures/gen/claude-code.js'
import { makeCodexFixture } from '../../fixtures/gen/codex.js'
import { apply } from '../../src/cli/apply.js'
import { digest, identities } from '../../src/cli/digest.js'
import * as gitSource from '../../src/core/sources/git.js'
import { defaultYear, parseArgs } from '../../src/cli/args.js'
import { buildViewModel } from '../../src/core/viewmodel.js'
import { derive } from '../../src/core/derive.js'
import { defaultPricing } from '../../src/core/pricing.js'
import { readStatsFile } from '../../src/core/stats-file.js'

let home: string
let claude: Awaited<ReturnType<typeof makeClaudeCodeFixture>>
let codex: Awaited<ReturnType<typeof makeCodexFixture>>

beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'yearwoven-cli-'))
  claude = await makeClaudeCodeFixture(new Date(2026, 5, 1))
  codex = await makeCodexFixture()
  // Exercise the current source even when CI hasn't rebuilt dist yet.
  await build({
    entryPoints: ['src/cli/index.ts'], outfile: join(home, 'cli.mjs'),
    platform: 'node', format: 'esm', target: 'node20', bundle: true,
  })
})

afterAll(async () => {
  for (const dir of [home, claude.home, codex.home]) await rm(dir, { recursive: true, force: true })
})

function cli(...args: string[]) {
  return cliWithEnv({}, ...args)
}

function cliWithEnv(env: NodeJS.ProcessEnv, ...args: string[]) {
  const { status, stderr, stdout } = spawnSync(process.execPath, ['cli.mjs', ...args], {
    cwd: home, encoding: 'utf8',
    env: {
      ...process.env, HOME: home, USERPROFILE: home, YEARWOVEN_DEBUG: '',
      GIT_CONFIG_GLOBAL: join(home, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', ...env,
    },
  })
  if (args.includes('-h') || args.includes('--help')) expect(stdout).toContain('Usage:')
  else expect(stdout).toBe('')
  return { status, stderr }
}

const collect = ['collect', '--year', '2026', '--no-git']

test('collect over synthetic ~/.claude + ~/.codex writes a valid StatsFile', async () => {
  const { status, stderr } = cli(...collect, '--claude-dir', claude.dir, '--codex-dir', codex.dir, '--out', 'sub/all.json')
  expect(status).toBe(0)
  const { raw } = await readStatsFile(join(home, 'sub/all.json'))
  expect(raw.year).toBe(2026)
  expect(raw.timeZone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
  expect(raw.warnings.join(' ')).not.toContain('Git')
  expect(Object.keys(raw.coverage)).toEqual(['claude-code', 'codex'])
  for (const [source, dates] of Object.entries(raw.coverage)) {
    expect(stderr).toContain(source)
    expect(stderr).toContain(dates.from)
    expect(stderr).toContain(dates.to)
  }
  const stats = derive(raw, defaultPricing)
  expect(stats).toMatchObject({ sessions: 5, agentRuns: 3 })
  expect(stderr).toContain('Sessions: ' + stats.sessions)
  expect(stderr).toContain('Agent runs: ' + stats.agentRuns)
  expect(stderr).toContain('Warnings: ' + raw.warnings.length)
  expect(stderr).not.toMatch(/web|archive|private|Invalid|\/u\//)
  expect(stderr).not.toContain(home)
})

test('Git discovery runs by default and counts warnings without printing them', async () => {
  const { status, stderr } = cli('collect', '--year', '2026', '--codex-dir', codex.dir, '--out', 'git.json')
  expect(status).toBe(0)
  const { raw } = await readStatsFile(join(home, 'git.json'))
  expect(raw.warnings).toContain('No Git email configured, skipping commits')
  expect(stderr).not.toContain('No Git email')
  expect(stderr).not.toContain('cleanupPeriodDays')
})

test('absent codex dir → codex omitted from coverage, exit 0', async () => {
  const { status, stderr } = cli(...collect, '--claude-dir', claude.dir, '--out', 'one.json')
  expect(status).toBe(0)
  expect(stderr).not.toContain('codex')
  expect(Object.keys((await readStatsFile(join(home, 'one.json'))).raw.coverage)).toEqual(['claude-code'])
})

test('cleanupPeriodDays tip shown when unset or at most 365', async () => {
  const dir = join(home, 'retention')
  await cp(claude.dir, dir, { recursive: true })
  const run = () => cli(...collect, '--claude-dir', dir, '--out', 'tip.json').stderr
  expect(run()).toContain('cleanupPeriodDays')
  for (const cleanupPeriodDays of [365, 366]) {
    await writeFile(join(dir, 'settings.json'), JSON.stringify({ cleanupPeriodDays }))
    expect(run().includes('cleanupPeriodDays')).toBe(cleanupPeriodDays === 365)
  }
})

test('merge two files → one file; derive works', async () => {
  expect(cli(...collect, '--claude-dir', claude.dir, '--out', 'a.json').status).toBe(0)
  expect(cli(...collect, '--codex-dir', codex.dir, '--out', 'b.json').status).toBe(0)
  const result = cli('merge', 'a.json', 'b.json', '--out', 'merged.json')
  expect(result.status).toBe(0)
  const { raw } = await readStatsFile(join(home, 'merged.json'))
  const stats = derive(raw, defaultPricing)
  expect(result.stderr).toContain('Sessions: ' + stats.sessions)
  expect(result.stderr).toContain('Agent runs: ' + stats.agentRuns)
  expect(stats.bySource['claude-code'].sessions).toBeGreaterThan(0)
  expect(stats.bySource.codex.sessions).toBeGreaterThan(0)
  expect(cli('merge', 'a.json', 'b.json', 'a.json').status).toBe(0)
  const merged = await readStatsFile(join(home, 'yearwoven/2026/stats.json'))
  expect(merged.raw.days).toEqual(raw.days)
  expect(merged.raw.warnings.join(' ')).not.toMatch(/\] \[/)
})

test('collect with no flags uses clock and machine defaults', async () => {
  const year = defaultYear()
  expect(cli('collect').status).toBe(0)
  const dir = join(home, 'yearwoven', String(year))
  const name = (await readdir(dir)).find(file => /^stats\.[a-f0-9]{8}\.json$/.test(file))!
  expect(name).toMatch(/^stats\.[a-f0-9]{8}\.json$/)
  const file = await readStatsFile(join(dir, name))
  expect(name).toBe('stats.' + file.machine + '.json')
  expect(file.raw.year).toBe(year)
})

test('parser retains repeated emails and sets build defaults', () => {
  expect(parseArgs(['collect', '--git-email', 'a@example.com', '--git-email', 'b@example.com'])).toMatchObject({
    gitEmails: ['a@example.com', 'b@example.com'], noGit: false,
  })
  expect(parseArgs(['build'])).toMatchObject({ host: '127.0.0.1', port: 4173, open: false })
})

test('unknown flag → usage + exit 2', () => {
  for (const args of [
    ['collect', '--unknown'], ['unknown'], ['collect', '--year', '2026x'], ['collect', '--out', '--no-git'],
    ['merge'], ['digest', '--profile', 'web'], ['apply'], ['build', '--stats', 's', '--yearbook', 'y'],
    ['build', '--port', '65536'], ['merge', 's', '--no-git'], ['collect', 'unexpected'],
    ['collect', '--year', '2025', '--year', '2026'], ['apply', 'a', 'b'],
  ]) {
    expect(cli(...args)).toEqual({ status: 2, stderr: expect.stringContaining('Usage:') })
  }
})

test('malformed merge input reports its filename without JSON content or stack', async () => {
  await writeFile(join(home, 'bad.json'), 'private-data')
  const { status, stderr } = cli('merge', 'bad.json')
  expect(status).toBe(1)
  expect(stderr.trim().split('\n')).toHaveLength(1)
  expect(stderr).toContain('bad.json')
  expect(stderr).not.toContain('private-data')
})

test('help prints usage on stdout and succeeds', () => {
  for (const flag of ['--help', '-h']) {
    expect(cli(flag)).toEqual({ status: 0, stderr: '' })
    expect(cli('collect', flag)).toEqual({ status: 0, stderr: '' })
  }
})

test('Claude Code and Codex worktree sessions share the main project with Git', async () => {
  const repo = join(home, 'main-project')
  const left = join(home, 'left'), right = join(home, 'right')
  const timestamp = '2026-06-01T12:00:00Z'
  const email = 'dev@example.com'
  await mkdir(repo)
  function git(...args: string[]) {
    execFileSync('git', ['-c', 'user.name=Developer', '-c', 'user.email=' + email, ...args], {
      cwd: repo, stdio: 'pipe',
      env: {
        HOME: home, PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: '1',
        GIT_AUTHOR_DATE: timestamp, GIT_COMMITTER_DATE: timestamp,
      },
    })
  }
  git('init', '-b', 'main')
  git('commit', '--allow-empty', '-m', 'base')
  git('worktree', 'add', '-b', 'left', left)
  git('worktree', 'add', '-b', 'right', right)
  git('commit', '--allow-empty', '-m', 'only on main')
  const dir = join(home, 'linked')
  await mkdir(join(dir, 'projects'), { recursive: true })
  await mkdir(join(dir, 'sessions/2026'), { recursive: true })
  await writeFile(join(dir, 'projects/one.jsonl'), JSON.stringify({
    type: 'user', sessionId: 'one', cwd: left, timestamp, message: { content: 'hello' },
  }))
  await writeFile(join(dir, 'sessions/2026/two.jsonl'), [
    { type: 'session_meta', payload: { id: 'two', cwd: right, originator: 'codex-tui' } },
    { type: 'event_msg', timestamp, payload: { type: 'user_message', message: 'hello' } },
  ].map(row => JSON.stringify(row)).join('\n'))
  expect(cli('collect', '--year', '2026', '--git-email', email, '--claude-dir', dir,
    '--codex-dir', dir, '--out', 'linked.json').status).toBe(0)
  const { raw } = await readStatsFile(join(home, 'linked.json'))
  expect(Object.keys(raw.projects)).toEqual(['main-project'])
  expect(raw.projects['main-project'].commitKeys).toHaveLength(2)
  expect(Object.values(raw.sessions).map(s => s.project)).toEqual(['main-project', 'main-project'])
})

test('digest uses human prompts, local identity redaction, default path and kind-aware merge', async () => {
  await writeFile(join(home, 'gitconfig'), '[user]\n name = Please check\n email = test@example.com\n')
  const args = ['digest', '--year', '2026', '--claude-dir', claude.dir, '--codex-dir', codex.dir]
  const path = join(home, 'yearwoven/2026/digest.json')
  const result = cli(...args)
  expect(result.status).toBe(0)
  const json = await readFile(path, 'utf8')
  const digest = JSON.parse(json)
  expect(digest).toMatchObject({ kind: 'yearwoven.digest', profile: 'cli', year: 2026 })
  expect(digest.available).toEqual(expect.arrayContaining(['prompts', 'please']))
  expect(digest.available).not.toContain('toolCalls')
  expect(json).toContain('«redacted» this')
  expect(json).not.toMatch(/private|Please check|task-notification|command-message|Please delegate|Please read summary|Please process notification/)
  expect(result.stderr).not.toContain(home)
  expect(result.stderr).toContain('~/yearwoven/2026/digest.json')
  expect(result.stderr).toContain(Buffer.byteLength(json) + ' bytes')
  expect(result.stderr).toContain(digest.samples.length + ' samples')
  expect(result.stderr).toContain('Review this file before giving it to an AI — it contains short excerpts of your prompts.')
  expect(cli(...args, '--out', 'another.json').status).toBe(0)
  expect(cli('merge', path, 'another.json', '--out', 'combined.json').status).toBe(0)
  expect(JSON.parse(await readFile(join(home, 'combined.json'), 'utf8')).profile).toBe('cli')
  await writeFile(join(home, 'retired.json'), JSON.stringify({ ...digest, profile: 'web' }))
  expect(cli('merge', 'retired.json').status).toBe(1)
  await writeFile(join(home, 'bad-digest.json'), JSON.stringify({ ...digest, samples: [{ source: 'private' }] }))
  expect(cli('merge', 'bad-digest.json').status).toBe(1)
  expect(cli(...collect, '--claude-dir', claude.dir, '--codex-dir', codex.dir, '--out', 'counts.json').status).toBe(0)
  expect(cli('merge', 'counts.json', path).stderr).toContain('Cannot merge stats and digests')
  await writeFile(join(home, 'extra.json'), JSON.stringify({ ...digest, statKeys: ['private'], available: ['private', 'sessions'], extra: 'private' }))
  expect(cli('merge', 'extra.json', '--out', 'clean.json').status).toBe(0)
  const clean = await readFile(join(home, 'clean.json'), 'utf8')
  expect(clean).not.toContain('private')
  expect(JSON.parse(clean).available).toEqual(['sessions'])
  await writeFile(join(home, 'legacy.json'), JSON.stringify({ ...digest, available: undefined }))
  expect(cli('merge', 'legacy.json', '--out', 'legacy-merged.json').status).toBe(0)
  expect(JSON.parse(await readFile(join(home, 'legacy-merged.json'), 'utf8')).available).toEqual([])
  await writeFile(join(home, 'invalid.json'), JSON.stringify({ ...digest, available: [1] }))
  expect(cli('merge', 'invalid.json').status).toBe(1)
})

test('digest merge scrubs receiving identities from both sample lists and labels', async () => {
  await writeFile(join(home, 'gitconfig'), '[user]\n name = Receiver Finch\n')
  await writeFile(join(home, 'incoming.json'), JSON.stringify({
    kind: 'yearwoven.digest', profile: 'cli', schemaVersion: 1, year: 2026, statKeys: [],
    samples: [{ month: 1, source: 'codex', project: 'Receiver Finch', text: 'Ask Receiver Finch for feedback' }],
    projects: [
      { label: 'Receiver Finch', samples: ['Review the new layout'] },
      { label: 'garden', samples: ['Review with Receiver Finch today'] },
    ],
  }))
  expect(cli('merge', 'incoming.json', '--out', 'received.json').status).toBe(0)
  const json = await readFile(join(home, 'received.json'), 'utf8')
  expect(json).not.toContain('Receiver Finch')
  const merged = JSON.parse(json)
  expect(merged.samples).toEqual([{ month: 1, source: 'codex', text: 'Ask «redacted» for feedback' }])
  expect(merged.projects).toEqual([{ label: 'garden', samples: ['Review with «redacted» today'] }])
})

test('digest merge discovers the receiving worktree from outside the checkout', async () => {
  const receiver = join(home, 'receiver')
  const main = join(receiver, 'main'), linked = join(receiver, 'linked')
  await mkdir(main, { recursive: true })
  const git = (...args: string[]) => execFileSync('git', ['-C', main, ...args], {
    env: { HOME: receiver, PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: '1' },
  })
  git('init', '-q', '-b', 'main')
  git('-c', 'user.name=Demo', '-c', 'user.email=demo@example.com', 'commit', '-q', '--allow-empty', '-m', 'base')
  git('worktree', 'add', '-q', '-b', 'linked', linked)
  git('config', 'extensions.worktreeConfig', 'true')
  git('-C', linked, 'config', '--worktree', 'user.name', 'Linked Wren')
  const project = join(linked, 'src/sub')
  await mkdir(project, { recursive: true })
  await mkdir(join(receiver, '.claude'))
  await writeFile(join(receiver, '.claude/history.jsonl'), JSON.stringify({
    project, sessionId: 'local', timestamp: '2026-06-01T12:00:00Z', display: 'Ask Linked Wren for feedback',
  }))
  const run = (...args: string[]) => cliWithEnv({ HOME: receiver, USERPROFILE: receiver }, ...args)
  expect(run('digest', '--year', '2026', '--out', 'daily.json').status).toBe(0)
  expect(await readFile(join(home, 'daily.json'), 'utf8')).toContain('Ask «redacted» for feedback')
  const text = 'Review with Linked Wren today'
  await writeFile(join(home, 'input.json'), JSON.stringify({
    kind: 'yearwoven.digest', profile: 'cli', schemaVersion: 1, year: 2026, statKeys: [],
    samples: [{ month: 1, source: 'codex', project: 'Linked Wren', text }],
    projects: [{ label: 'Linked Wren', samples: [text] }, { label: 'garden', samples: [text] }],
  }))
  const merge = ['merge', 'daily.json', 'input.json', '--out']
  expect(run(...merge, 'combo.json').status).toBe(0)
  const json = await readFile(join(home, 'combo.json'), 'utf8')
  expect.soft(json).not.toContain('Linked Wren')
  const merged = JSON.parse(json)
  expect.soft(merged.samples).toContainEqual({ month: 1, source: 'codex', text: 'Review with «redacted» today' })
  expect.soft(merged.projects).toContainEqual({ label: 'garden', samples: ['Review with «redacted» today'] })

  await writeFile(join(main, '.git/worktrees/linked/config.worktree'), '[broken\n')
  expect.soft(run(...merge, 'blocked.json')).toEqual({
    status: 1, stderr: 'yearwoven: Could not read Git identities for redaction\n',
  })
  expect(await readdir(home)).not.toContain('blocked.json')
})

test('digest merge uses the input year for receiving Codex history', async () => {
  const receiver = join(home, 'codex-receiver')
  const dir = join(receiver, '.codex/sessions/2042')
  await mkdir(dir, { recursive: true })
  const git = (...args: string[]) => execFileSync('git', ['-C', receiver, ...args], {
    env: { HOME: receiver, PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: '1' },
  })
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Local Raven')
  await writeFile(join(dir, 'session.jsonl'), JSON.stringify({
    type: 'session_meta', timestamp: '2042-06-01T12:00:00Z', payload: { cwd: receiver },
  }))
  for (const year of [2041, 2042]) {
    await writeFile(join(home, 'remote.json'), JSON.stringify({
      kind: 'yearwoven.digest', profile: 'cli', schemaVersion: 1, year, statKeys: [], projects: [],
      samples: [{ month: 1, source: 'codex', text: 'Ask Local Raven for feedback' }],
    }))
    const result = cliWithEnv({ HOME: receiver, USERPROFILE: receiver }, 'merge', 'remote.json', '--out', 'result.json')
    expect(result.status, result.stderr).toBe(0)
    expect(await readFile(join(home, 'result.json'), 'utf8'))
      .toContain(year === 2042 ? 'Ask «redacted» for feedback' : 'Ask Local Raven for feedback')
  }
})

test('apply resolves symlink parents and home aliases in build suggestions', async () => {
  const physical = join(home, 'physical/Finch'), alias = join(home, 'alias') + '/'
  await mkdir(join(physical, 'target/deep'), { recursive: true })
  await symlink(physical, join(home, 'alias'), 'junction')
  await symlink(join(physical, 'target/deep'), join(physical, 'link'), 'junction')
  expect(cli(...collect, '--out', 'stats.json').status).toBe(0)
  await writeFile(join(home, 'minimal.json'), '{"schemaVersion":1}')
  for (const [dir, out, actual, shown] of [
    [physical, physical + '/link/../symlink.json', 'target/symlink.json', '~/target/symlink.json'],
    [alias, join(physical, 'annual book.json'), 'annual book.json', "~/'annual book.json'"],
    [alias, 'physical/Finch/relative.json', 'relative.json', '~/relative.json'],
  ]) {
    const result = cliWithEnv({ HOME: dir, USERPROFILE: dir }, 'apply', 'minimal.json', '--stats', 'stats.json', '--out', out)
    expect(result.status, result.stderr).toBe(0)
    expect.soft(result.stderr).not.toContain('Finch')
    const arg = result.stderr.match(/^yearwoven build --yearbook (.+) --open$/m)![1]
    expect.soft(arg).toBe(shown)
    const expanded = execFileSync('sh', ['-c', 'printf "%s" ' + arg], { env: { HOME: dir }, encoding: 'utf8', cwd: home })
    const written = await realpath(join(physical, actual))
    await expect.soft(realpath(isAbsolute(expanded) ? expanded : join(home, expanded))).resolves.toBe(written)
  }
})

test('default summaries keep a symlinked yearwoven directory private and the suggestion builds', async () => {
  const dir = join(home, 'physical-home/Finch'), backup = join(home, 'backup/Finch/private')
  await mkdir(dir, { recursive: true })
  await mkdir(backup, { recursive: true })
  await symlink(backup, join(dir, 'yearwoven'), 'junction')
  await writeFile(join(home, 'minimal.json'), '{"schemaVersion":1}')
  await cp('dist/viewer.html', join(home, 'viewer.html'))
  const env = { HOME: dir, USERPROFILE: dir }
  const run = (...args: string[]) => {
    const result = cliWithEnv(env, ...args)
    expect(result.status, result.stderr).toBe(0)
    expect.soft(result.stderr).not.toContain('Finch')
    return result.stderr
  }
  expect.soft(run('digest', '--year', '2026')).toContain('~/yearwoven/2026/digest.json')
  await symlink(backup, join(home, 'local-output'), 'junction')
  expect.soft(run('digest', '--year', '2026', '--out', 'local-output/copy.json')).toContain('local-output/copy.json')
  const explicit = join(dir, 'yearwoven') + '/2026/../other.json'
  expect.soft(run('digest', '--year', '2026', '--out', explicit)).toContain('~/yearwoven/other.json')
  run(...collect)
  const summary = run('apply', 'minimal.json', '--year', '2026')
  expect.soft(summary).toContain('Using default stats file: ~/yearwoven/2026/stats.')
  expect.soft(summary).toContain('Wrote ~/yearwoven/2026/yearbook.json')
  const arg = summary.match(/^yearwoven build --yearbook (.+) --open$/m)![1]
  expect.soft(arg).toBe('~/yearwoven/2026/yearbook.json')
  const expanded = execFileSync('sh', ['-c', 'printf "%s" ' + arg], { env, encoding: 'utf8', cwd: home })
  expect(await realpath(isAbsolute(expanded) ? expanded : join(home, expanded)))
    .toBe(await realpath(join(backup, '2026/yearbook.json')))
  run('build', '--yearbook', expanded)
})

test('filesystem errors hide absolute home paths on reads and writes', async () => {
  const dir = join(home, 'private-home')
  await mkdir(join(dir, 'yearwoven/2026/digest.json'), { recursive: true })
  const run = (...args: string[]) => cliWithEnv({ HOME: dir, USERPROFILE: dir }, ...args)
  expect(run('digest', '--year', '2026', '--out', 'valid.json').status).toBe(0)
  const debug = cliWithEnv({ HOME: dir, USERPROFILE: dir, YEARWOVEN_DEBUG: '1' }, 'build', '--yearbook', join(dir, 'missing.json'))
  expect.soft(debug.stderr).not.toContain(dir)
  for (const args of [['digest', '--year', '2026'], ['merge', 'valid.json'], ['build', '--yearbook', join(dir, 'missing.json')]]) {
    const result = run(...args)
    expect(result.status).toBe(1)
    expect.soft(result.stderr).not.toContain(dir)
    expect.soft(result.stderr).toContain(args[0] === 'build' ? 'ENOENT' : 'EISDIR')
    expect.soft(result.stderr).toContain(args[0] === 'build' ? '~/missing.json' : '~/yearwoven/2026/digest.json')
  }
})

test('ZIP fallback with empty PATH supports stats only', async () => {
  const run = (...args: string[]) => cliWithEnv({ PATH: '' }, ...args)
  expect(run(...collect, '--out', 'offline.json').status).toBe(0)
  expect(run('merge', 'offline.json', '--out', 'offline-merged.json').status).toBe(0)
  await cp('dist/viewer.html', join(home, 'viewer.html'))
  expect(run('build', '--year', '2026', '--stats', 'offline-merged.json').status).toBe(0)
  await writeFile(join(home, 'offline-minimal.json'), '{"schemaVersion":1}')
  expect(cli('digest', '--year', '2026', '--out', 'offline-digest.json').status).toBe(0)
  for (const args of [['digest'], ['digest', '--no-git'], ['merge', 'offline-digest.json'],
    ['apply', 'offline-minimal.json', '--stats', 'offline.json']]) {
    expect(run(...args)).toEqual({ status: 1, stderr: 'yearwoven: Could not read Git identities for redaction\n' })
  }
})

test('apply hides home and suggests a shell-safe yearbook path', async () => {
  expect(cli(...collect, '--claude-dir', claude.dir).status).toBe(0)
  await writeFile(join(home, 'minimal.json'), JSON.stringify({ schemaVersion: 1 }))
  for (const path of ['yearwoven/2026/yearbook.json', "my books/Finch's $HOME.json"]) {
    const out = path.startsWith('yearwoven') ? [] : ['--out', join(home, path)]
    const result = cli('apply', '--year', '2026', 'minimal.json', ...out)
    expect(result.status, result.stderr).toBe(0)
    expect.soft(result.stderr).not.toContain(home)
    const command = result.stderr.match(/^yearwoven build --yearbook (.+) --open$/m)![1]
    expect.soft(execFileSync('sh', ['-c', 'printf "%s\\n" ' + command], {
      env: { HOME: home }, encoding: 'utf8', cwd: home,
    })).toBe(join(home, path) + '\n')
  }
})

test('apply counts local prompts, merges stats, reports drops privately and writes a yearbook', async () => {
  await cp(claude.dir, join(home, '.claude'), { recursive: true })
  await writeFile(join(home, 'gitconfig'), '[user]\n name = SyntheticName\n email = synthetic@example.com\n')
  expect(cli(...collect, '--out', 'local/a.json').status).toBe(0)
  expect(cli(...collect, '--claude-dir', 'missing', '--codex-dir', codex.dir, '--out', 'b.json').status).toBe(0)
  await cp(codex.dir, join(home, '.codex'), { recursive: true })
  const second = await readStatsFile(join(home, 'b.json'))
  second.raw.projects.ZinniaVault = second.raw.projects.web
  await writeFile(join(home, 'b.json'), JSON.stringify({ ...second, machine: 'second', machines: undefined }))
  await writeFile(join(home, 'enrichment.json'), JSON.stringify({
    schemaVersion: 1, eras: [], rapidFire: [
      { stat: 'prompts', line: { public: 'Sent {prompts}', reveal: 'Sent {prompts}' } },
      { stat: 'sessions', line: { public: 'SyntheticName {sessions}', reveal: 'Chats {sessions}' } },
      { stat: 'commits', line: { public: 'Made {commits}', reveal: 'Made {commits}' } },
    ],
    topics: [null, { category: 'Learning', label: 'Review', match: ['check'], count: 100 },
      { category: 'SyntheticName', label: 'Feedback', match: ['suggestion'] }],
    growth: { public: 'Zinnia vault', reveal: 'Well done' },
    title: { text: 'SyntheticName', why: { public: 'synthetic@example.com', reveal: 'Well done' } },
  }))
  const args = ['apply', 'enrichment.json', '--stats', 'local/a.json', '--stats', 'b.json']
  const result = cli(...args)
  expect(result.status).toBe(0)
  expect(result.stderr).toContain('title.text')
  expect(result.stderr).toContain('topics[2].category')
  expect(result.stderr).toContain('yearwoven build --yearbook local/yearbook.json --open')
  const json = await readFile(join(home, 'local/yearbook.json'), 'utf8')
  expect(json).not.toMatch(/SyntheticName|Please check this/)
  expect(result.stderr).not.toMatch(/SyntheticName|synthetic@example\.com/i)
  expect(result.stderr).not.toContain('ZinniaVault')
  expect(result.stderr).toContain('growth.public: public line matches project label.')
  const detailed = cli(...args, '--show-terms', '--out', 'detail.json')
  expect(detailed.stderr).toContain("title.text: public line matches private term '[your git identity]'")
  expect(detailed.stderr).toContain("title.why.public: public line matches private term '[your git identity]'")
  expect(detailed.stderr).toContain("growth.public: public line matches project label 'ZinniaVault'")
  expect(detailed.stderr).toContain("stat not available 'commits'")
  expect(result.stderr).toContain('Hint: use broader public wording')
  expect(JSON.stringify(JSON.parse(json).enrichment)).not.toContain('ZinniaVault')
  expect(result.stderr).toContain('Topics kept 2/3')
  expect(result.stderr).toMatch(/^Topic matches: 2, 0$/m)
  expect(result.stderr).toContain('Eras kept 0/0')
  expect(result.stderr).toContain('Rapid-fire: 1 public, 1 reveal-only, 1 dropped')
  expect(result.stderr).toContain('Fallbacks: title, bigOne, growth')
  expect(JSON.parse(json)).toMatchObject({
    kind: 'yearwoven.yearbook', meta: { year: 2026, machines: 2 }, stats: { sessions: 5 },
    enrichment: { topics: [{ category: 'Learning', count: 2 }, { category: 'Other interests' }] },
  })
  const options = { hiddenTopics: [], hiddenProjects: [], showCost: true }
  const book = JSON.parse(json)
  const ranking = (mode: 'public' | 'reveal') =>
    buildViewModel(book, { ...options, mode }).find(scene => scene.id === 'topTopics')
  expect(ranking('public')?.coverageNote).toBe("Topics counted on this machine's data")
  expect(ranking('public')?.data.rows).toContainEqual({ label: 'Learning', value: 2 })
  expect(ranking('reveal')?.data.rows).toContainEqual({ label: 'Review', value: 2 })
  expect(cli(...args, '--out', 'custom/y.json', '--claude-dir', 'missing', '--codex-dir', 'missing').status).toBe(0)
  expect(JSON.parse(await readFile(join(home, 'custom/y.json'), 'utf8')).enrichment.topics[0].count).toBe(0)
  expect(JSON.parse(await readFile(join(home, 'custom/y.json'), 'utf8')).kind).toBe('yearwoven.yearbook')
  await writeFile(join(home, 'enrichment.json'), '{"private-example":}')
  const bad = cli(...args)
  expect(bad.status).toBe(1)
  expect(bad.stderr).not.toContain('private-example')
  expect(await readFile(join(home, 'local/yearbook.json'), 'utf8')).toBe(json)
})

test('January defaults to previous year for collect and digest', () => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date(2027, 0, 15))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const cmd of ['collect', 'digest']) {
      expect.soft(parseArgs([cmd])).toMatchObject({ year: 2026 })
      expect(parseArgs([cmd, '--year', '2027'])).toMatchObject({ year: 2027 })
    }
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/January.*2026/))
    vi.setSystemTime(new Date(2027, 1, 1))
    expect(defaultYear()).toBe(2027)
  } finally {
    vi.restoreAllMocks()
    vi.useRealTimers()
  }
})

test('saved merges preserve legacy machine IDs and warn about partial overlap through apply', async () => {
  const args = ['--claude-dir', claude.dir, '--codex-dir', codex.dir]
  expect(cli(...collect, ...args, '--out', 'both.json').status).toBe(0)
  const file = await readStatsFile(join(home, 'both.json'))
  await writeFile(join(home, 'old.json'), JSON.stringify({ ...file, machine: 'old', machines: undefined }))
  expect(cli(...collect, '--claude-dir', claude.dir, '--codex-dir', 'absent', '--out', 'solo.json').status).toBe(0)
  const result = cli('merge', 'old.json', 'solo.json', '--out', 'union.json')
  expect.soft(result.stderr).toMatch(/overlap|doubled/i)
  await writeFile(join(home, 'none.json'), '{"schemaVersion":1,"topics":[],"eras":[],"rapidFire":[]}')
  expect(cli('apply', 'none.json', '--stats', 'union.json', '--out', 'union-book.json').status).toBe(0)
  expect(JSON.parse(await readFile(join(home, 'union-book.json'), 'utf8')).meta).toMatchObject({ machines: 2, overlap: true })
})

test('apply ignores other local sessions and activity after collection', async () => {
  const folder = join(home, 'isolated')
  await mkdir(join(folder, 'projects'), { recursive: true })
  const log = join(folder, 'projects', 'example.jsonl')
  const line = (sessionId: string, day: number, content: string) => JSON.stringify({
    sessionId, type: 'user', timestamp: Date.UTC(2026, 2, day), message: { content },
  })
  const first = line('included', 1, 'saffron')
  await writeFile(log, first)
  const args = ['--claude-dir', folder, '--codex-dir', 'absent']
  expect(cli(...collect, ...args, '--out', 'bounds.json').status).toBe(0)
  await writeFile(log, [first, line('included', 2, 'harvest'), line('absent', 1, 'orchard')].join('\n'))
  await writeFile(join(home, 'topics.json'), JSON.stringify({ schemaVersion: 1, eras: [], rapidFire: [],
    topics: ['saffron', 'harvest', 'orchard'].map(label => ({ category: 'Garden', label, match: [label] })) }))
  expect(cli('apply', 'topics.json', '--stats', 'bounds.json', ...args).stderr).toContain('Topic matches: 1, 0, 0')
})

test('the CLI rejects retired import flags on every former entry point', () => {
  for (const args of [['collect'], ['digest'], ['apply', 'a.json']])
    expect(() => parseArgs([...args, '--import', 'a.zip'])).toThrow(/Unknown flag/)
})

test('digest redacts the identity of a discovered repository', async () => {
  const repo = join(home, 'identity-repo')
  const dir = join(home, 'identity-logs')
  await mkdir(join(dir, 'projects'), { recursive: true })
  const env = { HOME: home, PATH: process.env.PATH, GIT_CONFIG_NOSYSTEM: '1' }
  execFileSync('git', ['init', '-q', repo], { env })
  execFileSync('git', ['-C', repo, 'config', 'user.name', 'Local Author'], { env })
  // A scoped --local query alone misses included identities.
  const included = join(home, 'included-config')
  await writeFile(included, '[user]\n name = Included Author\n')
  execFileSync('git', ['-C', repo, 'config', 'include.path', included], { env })
  await writeFile(join(dir, 'projects/one.jsonl'), JSON.stringify({
    type: 'user', sessionId: 'one', cwd: repo, timestamp: '2026-06-01T12:00:00Z',
    message: { content: 'Review changes by Local Author today with Included Author' },
  }))
  const result = cli('digest', '--year', '2026', '--claude-dir', dir, '--out', 'identity.json')
  expect(result.status).toBe(0)
  const json = await readFile(join(home, 'identity.json'), 'utf8')
  expect(json).toContain('Review changes by «redacted» today')
  expect(json + result.stderr).not.toContain('Local Author')
  expect(json).toContain('today with «redacted»')
  expect(json + result.stderr).not.toContain('Included Author')
})

test.each([
  ['digest', 'global'], ['digest', 'repository'],
  ['apply', 'global'], ['apply', 'repository'],
  ['digest', 'missing'], ['digest', 'missing with fallback'],
  ['apply', 'missing'], ['apply', 'missing with fallback'],
])('%s aborts before writing on %s identity failure', async (command, scope) => {
  const repo = join(home, 'synthetic-repo', '.git')
  const file = command + '-' + scope + '.json'
  const out = join(home, file)
  const options = { year: 2026, out, claudeDir: claude.dir, codexDir: codex.dir }
  const stats = join(home, 'identity-stats.json')
  const enrichment = join(home, 'identity-enrichment.json')
  if (command === 'apply') {
    expect(cli(...collect, '--claude-dir', claude.dir, '--out', stats).status).toBe(0)
    await writeFile(enrichment, JSON.stringify({ schemaVersion: 1, topics: [], eras: [], rapidFire: [] }))
  }
  const roots = vi.spyOn(gitSource, 'resolveProjectRoots').mockResolvedValue({
    repos: new Map([[repo, 'synthetic']]), gitDirs: new Set([repo]), skipped: 0,
  })
  // Only discovery is simulated for vanished repositories. Run real Git outside
  // the checkout so neither its config nor the host's config supplies a name.
  const realGit = gitSource.git
  if (scope.startsWith('missing')) {
    const config = join(home, 'fallback-config')
    await writeFile(config, scope === 'missing' ? '' : '[user]\n name = Global Author\n email = global@example.com\n')
    vi.stubEnv('GIT_CONFIG_GLOBAL', config)
    vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1')
  }
  const git = vi.spyOn(gitSource, 'git').mockImplementation(async args => {
    if (scope.startsWith('missing')) return realGit(['-C', home, ...args])
    if (args.includes(repo) === (scope === 'repository') && args.includes('user.email'))
      throw Object.assign(new Error('Synthetic Author ' + repo), { code: 128, stdout: '', stderr: repo })
    return 'Synthetic Author'
  })
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    const run = command === 'apply'
      ? apply({ ...options, command, stats: [stats], enrichment, showTerms: false })
      : digest({ ...options, command: 'digest', noGit: false })
    await expect.soft(run).rejects.toThrow(/^Could not read Git identities for redaction$/)
    expect.soft(log).not.toHaveBeenCalled()
    await expect(readdir(home)).resolves.not.toContain(file)
  } finally {
    log.mockRestore()
    git.mockRestore()
    roots.mockRestore()
    vi.unstubAllEnvs()
  }
})

test.each([
  { stdout: '', stderr: 'Synthetic diagnostic' },
  { stdout: 'Synthetic partial value', stderr: '' },
])('rejects Git exit 1 with nonempty output %j', async output => {
  const git = vi.spyOn(gitSource, 'git').mockRejectedValue(Object.assign(new Error(), { code: 1, ...output }))
  try {
    await expect(identities()).rejects.toThrow(/^Could not read Git identities for redaction$/)
  } finally {
    git.mockRestore()
  }
})

test('permits an unset Git identity key with empty output', async () => {
  const git = vi.spyOn(gitSource, 'git').mockRejectedValue(Object.assign(new Error(), { code: 1, stdout: '', stderr: '' }))
  try {
    await expect(identities()).resolves.toHaveLength(1)
  } finally {
    git.mockRestore()
  }
})

test('apply with default stats prints only a generic error for broken global config', async () => {
  expect(cli(...collect, '--claude-dir', claude.dir).status).toBe(0)
  const config = join(home, 'gitconfig')
  const previous = (await readdir(home)).includes('gitconfig') ? await readFile(config) : undefined
  await writeFile(join(home, 'default-enrichment.json'), JSON.stringify({ schemaVersion: 1 }))
  try {
    await writeFile(config, '[Synthetic Author\n')
    const result = cli('apply', '--year', '2026', 'default-enrichment.json', '--out', 'default-output.json')
    expect(result).toEqual({ status: 1, stderr: 'yearwoven: Could not read Git identities for redaction\n' })
    expect(await readdir(home)).not.toContain('default-output.json')
  } finally {
    if (previous) await writeFile(config, previous)
    else await rm(config)
  }
})
