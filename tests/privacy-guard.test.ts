import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { findLeaks } from '../scripts/check-private.mjs'

it('flags forbidden literals and generic leaks in tracked files', () => {
  const path = 'sample.txt'
  const leaks = [
    ['', 'home', 'alice', 'x'].join('/'),
    ['C:', 'Users', 'bob'].join('\\'),
    ['jane', 'corp.com'].join('@'),
    'sk-ant-' + 'abc123…',
    'Private.Repo',
  ]
  const text = leaks.join('\r\n')
  expect(findLeaks([{ path, text }], ['private.repo'])).toEqual(
    leaks.map((match, index) => ({ path, line: index + 1, match })),
  )
})

it('matches absolute home directories, bare or with a path, but not relative or URL paths', () => {
  const path = 'sample.txt'
  const home = ['', 'home', 'alice'].join('/')
  const text = ['home', 'docs' + home + '/page', 'https://example.com' + home + '/page'].join(' ')
  expect(findLeaks([{ path, text }], [])).toEqual([])
  for (const [line, match] of [
    ['cwd="' + home + '/"', home + '/'],
    ['"cwd":"' + home + '"', home],
    ['path ' + home, home],
    ['at ' + home + ', ok', home + ','],
    [home + '/x', home + '/x'],
  ]) expect(findLeaks([{ path, text: line }], []), line).toEqual([{ path, line: 1, match }])
})

it('matches /Users only as an absolute path', () => {
  const users = ['', 'Users', 'alice'].join('/')
  expect(findLeaks([{ path: 'a.txt', text: 'docs' + users + '/x' }], [])).toEqual([])
  expect(findLeaks([{ path: 'a.txt', text: 'open ' + users + '/x' }], [])).toHaveLength(1)
})

it.each(['home', 'Users'])('detects %s paths in file URLs and after escaped whitespace', root => {
  const match = ['', root, 'alice', 'src', 'index.ts:7'].join('/')
  const path = 'sample.txt'
  for (const prefix of ['at file://', 'at file://localhost', 'trace\\n', 'trace\\r', 'trace\\t']) {
    expect.soft(findLeaks([{ path, text: prefix + match }], []), prefix).toEqual([{ path, line: 1, match }])
  }
  for (const prefix of ['docs', '../docs', 'https://example.com']) {
    expect(findLeaks([{ path, text: prefix + match }], [])).toEqual([])
  }
})

it('allows public addresses and treats forbidden entries literally', () => {
  const text = '123+me@users.noreply.github.com jane@example.com privateXrepo'
  expect(findLeaks([{ path: 'safe.txt', text }], ['private.repo'])).toEqual([])
})

it('checks forbidden terms in directory names once across staged and working copies', () => {
  const path = 'Hidden.Literal/sample.txt'
  expect(findLeaks([{ path, text: 'a' }, { path, text: 'b' }], ['hidden.literal'])).toEqual([
    { path, line: 0, match: 'Hidden.Literal' },
  ])
})

function createRepo() {
  const cwd = mkdtempSync(join(tmpdir(), 'guard-'))
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }))
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  env.GIT_CONFIG_GLOBAL = join(cwd, 'gitconfig')
  env.GIT_CONFIG_NOSYSTEM = '1'
  const git = (...args: string[]) => execFileSync('git', args, { cwd, env })
  git('init', '-q')
  const check = () => spawnSync(process.execPath, [resolve('scripts/check-private.mjs')], {
    cwd, env, encoding: 'utf8',
  })
  const commit = () => git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.com',
    'commit', '-qm', 'fixture')
  return { cwd, env, git, check, commit }
}

it('checks tracked names once, even without a private list, without printing the name', () => {
  const { cwd, git, check } = createRepo()
  const name = ['jane', 'corp.com'].join('@')
  writeFileSync(join(cwd, name), 'public')
  expect(check().status).toBe(0)
  git('add', name)
  const result = check()
  expect(result.status).toBe(1)
  expect(result.stdout.trim()).toBe('1 leak')
  expect(result.stderr).toContain('file name')
  expect(result.stderr).not.toContain(name)
})

it('checks staged content even when the working copy is clean', () => {
  const { cwd, git, check } = createRepo()
  const file = join(cwd, 'sample.txt')
  writeFileSync(file, 'public\nHidden.Literal')
  git('add', 'sample.txt')
  writeFileSync(file, 'public')
  expect(check().status).toBe(0)
  mkdirSync(join(cwd, '.plans'))
  writeFileSync(join(cwd, '.plans/forbidden.txt'), '# public\n\nhidden.literal\n')
  const result = check()
  expect(result.status).toBe(1)
  expect(result.stdout.trim()).toBe('1 leak')
  expect(result.stderr).toContain('sample.txt:2')
  expect(result.stderr).not.toContain('Hidden.Literal')
})

it('ignores documented private outputs and keeps fixtures visible', () => {
  const files = ['stats.json', 'stats.12345678.json', 'stats-laptop.json', 'digest-local.json', 'digest.json',
    'merged.json', 'enrichment.json', 'yearbook.json', 'yearwoven-out/index.html', 'yearwoven-prompt.txt']
  const result = execFileSync('git', ['check-ignore', '--no-index', ...files, 'fixtures/stats.json'], { encoding: 'utf8' })
  expect(result.trim().split('\n')).toEqual(files)
})

it('reports a committed leak cleaned only in the working copy without a term list', () => {
  const { cwd, git, check, commit } = createRepo()
  const file = join(cwd, 'sample.txt')
  writeFileSync(file, ['', 'home', 'alice'].join('/'))
  git('add', 'sample.txt')
  commit()
  writeFileSync(file, 'public')
  const result = check()
  expect(result.status).toBe(1)
  expect(result.stdout.trim()).toBe('1 leak')
  expect(result.stderr.trim()).toBe('sample.txt:1: potential private data')
})

it('reports a committed dangling symlink target once on a clean checkout', () => {
  const { cwd, git, check, commit } = createRepo()
  symlinkSync(['', 'Users', 'alice', 'missing'].join('/'), join(cwd, 'ref'))
  git('add', 'ref')
  commit()
  expect(git('status', '--porcelain').toString()).toBe('')
  const result = check()
  expect(result.status).toBe(1)
  expect(result.stdout.trim()).toBe('1 leak')
  expect(result.stderr.trim()).toBe('ref:1: potential private data')
})

it('checks changed working symlink text without reading the destination', () => {
  const { cwd, git, check, commit } = createRepo()
  const link = join(cwd, 'ref')
  writeFileSync(join(cwd, 'target'), ['', 'home', 'alice'].join('/'))
  symlinkSync('target', link)
  git('add', 'ref')
  commit()
  expect(check().status).toBe(0)
  unlinkSync(link)
  symlinkSync(['', 'home', 'alice'].join('/'), link)
  const result = check()
  expect(result.status).toBe(1)
  expect(result.stderr.trim()).toBe('ref:1: potential private data')
})

it('fails closed without printing the tracked name when an index blob is missing', () => {
  const { git, check } = createRepo()
  const name = ['fixture', 'invalid.test'].join('@')
  const length = git('hash-object', '--stdin').toString().trim().length
  git('update-index', '--add', '--cacheinfo', '100644', '1'.repeat(length), name)
  const result = check()
  expect(result.status).toBe(1)
  expect(result.stderr.trim()).toBe('Privacy check failed: unable to scan tracked files')
  expect(result.stdout).toBe('')
})

const unitSteps = readFileSync('.github/workflows/ci.yml', 'utf8').split('  e2e:')[0]
  .split(/^ +- run: /m).map(step => step.trim())

it('checks checkout privacy before the CI build', () => {
  const scan = unitSteps.indexOf('pnpm check:private')
  expect(scan).toBeGreaterThan(-1)
  expect(scan).toBeLessThan(unitSteps.indexOf('pnpm build'))
})

it.each([
  ['default settings', ''],
  ['required signing', '[gpg]\nformat = ssh\n[commit]\ngpgSign = true\n'],
  ['hidden untracked files', '[status]\nshowUntrackedFiles = no\n'],
])('rejects changed and untracked dist files in CI without printing contents or names (%s)', (_, config) => {
  const { cwd, env, git, commit } = createRepo()
  env.HOME = cwd
  writeFileSync(join(cwd, '.gitconfig'), config)
  const step = unitSteps[unitSteps.indexOf('pnpm build') + 1].replace(/^\|/, '')
  const run = () => spawnSync('bash', ['-e', '-c', step], { cwd, env, encoding: 'utf8' })
  mkdirSync(join(cwd, 'dist'))
  const file = join(cwd, 'dist/cli.mjs')
  writeFileSync(file, 'private-marker')
  git('add', 'dist')
  commit()
  expect(run().status).toBe(0)
  writeFileSync(file, 'public')
  const changed = run()
  expect(changed.status).toBe(1)
  expect(changed.stdout + changed.stderr).not.toContain('private-marker')
  git('restore', 'dist')
  writeFileSync(join(cwd, 'dist/private-marker'), 'extra')
  const extra = run()
  expect(extra.status).toBe(1)
  expect(extra.stdout + extra.stderr).not.toContain('private-marker')
})
