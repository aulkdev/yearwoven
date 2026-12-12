import { spawnSync } from 'node:child_process'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'esbuild'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { makeClaudeCodeFixture } from '../../fixtures/gen/claude-code.js'
import { makeCodexFixture } from '../../fixtures/gen/codex.js'
import { parseArgs } from '../../src/cli/args.js'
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
  const { status, stderr, stdout } = spawnSync(process.execPath, ['cli.mjs', ...args], {
    cwd: home, encoding: 'utf8',
    env: {
      ...process.env, HOME: home, USERPROFILE: home, YEARWOVEN_DEBUG: '',
      GIT_CONFIG_GLOBAL: join(home, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1',
    },
  })
  expect(stdout).toBe('')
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
  expect(stderr).toContain('Sessions: ' + Object.keys(raw.sessions).length)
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
})

test('absent codex dir → codex omitted from coverage, exit 0', async () => {
  const { status, stderr } = cli(...collect, '--claude-dir', claude.dir, '--out', 'one.json')
  expect(status).toBe(0)
  expect(stderr).not.toContain('codex')
  expect(Object.keys((await readStatsFile(join(home, 'one.json'))).raw.coverage)).toEqual(['claude-code'])
})

test('cleanupPeriodDays tip shown when unset or at most 365', async () => {
  const run = () => cli(...collect, '--claude-dir', claude.dir, '--out', 'tip.json').stderr
  expect(run()).toContain('cleanupPeriodDays')
  for (const cleanupPeriodDays of [365, 366]) {
    await writeFile(join(claude.dir, 'settings.json'), JSON.stringify({ cleanupPeriodDays }))
    expect(run().includes('cleanupPeriodDays')).toBe(cleanupPeriodDays === 365)
  }
})

test('merge two files → one file; derive works', async () => {
  expect(cli(...collect, '--claude-dir', claude.dir, '--out', 'a.json').status).toBe(0)
  expect(cli(...collect, '--codex-dir', codex.dir, '--out', 'b.json').status).toBe(0)
  expect(cli('merge', 'a.json', 'b.json', '--out', 'merged.json').status).toBe(0)
  const { raw } = await readStatsFile(join(home, 'merged.json'))
  const stats = derive(raw, defaultPricing)
  expect(stats.bySource['claude-code'].sessions).toBeGreaterThan(0)
  expect(stats.bySource.codex.sessions).toBeGreaterThan(0)
  expect(cli('merge', 'a.json', 'b.json', 'a.json').status).toBe(0)
  const merged = await readStatsFile(join(home, 'yearwoven/2026/stats.json'))
  expect(merged.raw.warnings.filter(w => w.includes('sessions appear'))).toHaveLength(1)
  expect(merged.raw.warnings.join(' ')).not.toMatch(/\] \[/)
})

test('bare invocation collects with clock and machine defaults before the build note', async () => {
  const year = new Date().getFullYear()
  const { status, stderr } = cli()
  expect(status).toBe(0)
  expect(stderr).toContain('yearwoven build: not implemented yet')
  const dir = join(home, 'yearwoven', String(year))
  const [name] = await readdir(dir)
  expect(name).toMatch(/^stats\.[a-f0-9]{8}\.json$/)
  const file = await readStatsFile(join(dir, name))
  expect(name).toBe('stats.' + file.machine + '.json')
  expect(file.raw.year).toBe(year)
})

test('parser retains repeated emails and imports and sets build defaults', () => {
  expect(parseArgs(['collect', '--git-email', 'a@example.com', '--git-email', 'b@example.com',
    '--import', 'a.zip', '--import', 'b.json'])).toMatchObject({
    gitEmails: ['a@example.com', 'b@example.com'], imports: ['a.zip', 'b.json'], noGit: false,
  })
  expect(parseArgs(['build'])).toMatchObject({ host: '127.0.0.1', port: 4173, open: false })
})

test('unknown flag → usage + exit 2', () => {
  for (const args of [
    ['collect', '--unknown'], ['unknown'], ['collect', '--year', '2026x'], ['collect', '--out', '--no-git'],
    ['merge'], ['digest', '--profile', 'bad'], ['apply'], ['build', '--stats', 's', '--yearbook', 'y'],
    ['build', '--port', '65536'], ['merge', 's', '--no-git'], ['collect', 'unexpected'],
    ['collect', '--year', '2025', '--year', '2026'], ['apply', 'a', 'b'],
  ]) {
    expect(cli(...args)).toEqual({ status: 2, stderr: expect.stringContaining('Usage:') })
  }
})

test('future commands and repeatable imports report their specific usage errors', () => {
  for (const args of [
    ['digest', '--profile', 'web', '--out', 'd'], ['digest', '--profile', 'cli'],
    ['apply', 'e', '--stats', 's', '--out', 'y'],
    ['build', '--yearbook', 'y', '--out', 'dir', '--open', '--host', '127.0.0.1', '--port', '4173'],
    ['build', '--stats', 's'],
  ]) {
    expect(cli(...args)).toEqual({ status: 2, stderr: 'yearwoven ' + args[0] + ': not implemented yet\n' })
  }
  expect(cli(...collect, '--import', 'a.zip', '--import', 'b.json')).toEqual({
    status: 2, stderr: 'imports arrive in a later version\n',
  })
})

test('malformed merge input reports its filename without JSON content or stack', async () => {
  await writeFile(join(home, 'bad.json'), 'private-data')
  const { status, stderr } = cli('merge', 'bad.json')
  expect(status).toBe(1)
  expect(stderr.trim().split('\n')).toHaveLength(1)
  expect(stderr).toContain('bad.json')
  expect(stderr).not.toContain('private-data')
})
