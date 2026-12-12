import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, it } from 'vitest'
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

it('allows public addresses and treats forbidden entries literally', () => {
  const text = '123+me@users.noreply.github.com jane@example.com privateXrepo'
  expect(findLeaks([{ path: 'safe.txt', text }], ['private.repo'])).toEqual([])
})

it('checks staged content even when the working copy is clean', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guard-'))
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  try {
    const git = (...args: string[]) => execFileSync('git', args, { cwd, env })
    git('init', '-q')
    const file = join(cwd, 'sample.txt')
    writeFileSync(file, 'public\nHidden.Literal')
    git('add', 'sample.txt')
    writeFileSync(file, 'public')
    const check = () => spawnSync(process.execPath, [resolve('scripts/check-private.mjs')], {
      cwd, env, encoding: 'utf8',
    })
    expect(check().status).toBe(0)
    mkdirSync(join(cwd, '.plans'))
    writeFileSync(join(cwd, '.plans/forbidden.txt'), '# public\n\nhidden.literal\n')
    const result = check()
    expect(result.status).toBe(1)
    expect(result.stdout.trim()).toBe('1 leak')
    expect(result.stderr).toContain('sample.txt:2')
    expect(result.stderr).not.toContain('Hidden.Literal')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
