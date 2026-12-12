import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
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
  const git = (...args: string[]) => execFileSync('git', args, { cwd, env })
  git('init', '-q')
  const check = () => spawnSync(process.execPath, [resolve('scripts/check-private.mjs')], {
    cwd, env, encoding: 'utf8',
  })
  return { cwd, git, check }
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
