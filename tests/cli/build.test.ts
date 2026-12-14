import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { chmod, stat, copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { request } from 'node:http'
import { createServer } from 'node:net'
import { networkInterfaces, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { defaultYear } from '../../src/cli/args.js'
import { build as buildStory } from '../../src/cli/build.js'
import { isLoopback, serve } from '../../src/cli/serve.js'
import { copy, fallbackTitle } from '../../src/core/copy.js'
import { StatsBuilder } from '../../src/core/stats-builder.js'
import { createStatsFile, writeStatsFile } from '../../src/core/stats-file.js'
import { buildViewModel } from '../../src/core/viewmodel.js'
import type { Yearbook } from '../../src/core/yearbook.js'

let home: string
beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'yearwoven-build-'))
  await build({
    entryPoints: ['src/cli/index.ts'], outfile: join(home, 'bin/cli.mjs'),
    platform: 'node', format: 'esm', target: 'node20', bundle: true,
  })
  await copyFile('dist/viewer.html', join(home, 'bin/viewer.html'))
})
afterAll(() => rm(home, { recursive: true, force: true }))

function cli(...args: string[]) {
  return spawnSync(process.execPath, ['bin/cli.mjs', 'build', ...args], {
    cwd: home, encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home, YEARWOVEN_DEBUG: '' },
  })
}

async function injected(dir: string): Promise<Yearbook> {
  const html = await readFile(join(home, dir, 'index.html'), 'utf8')
  expect(html.includes('__YEARBOOK__')).toBe(false)
  const json = html.match(/<script id="yearbook" type="application\/json">([\s\S]*?)<\/script>/)![1]
  expect(json).not.toMatch(/[<\u2028\u2029]/)
  return JSON.parse(json)
}

test('injected JSON with "</script>" in a label does not break out', async () => {
  const book: Yearbook = JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
  book.stats.projects[0].label = "</script> __YEARBOOK__ $& $' $$ \u2028\u2029"
  await writeFile(join(home, 'book.json'), JSON.stringify(book))
  const result = cli('--yearbook', 'book.json')
  expect(result.status, result.stderr).toBe(0)
  expect(result.stderr).toMatch(/personal stats.*PNG/)
  expect(await injected('yearwoven-out')).toEqual(book)
})

test('build --stats with merged stats from two machines sets meta.machines=2', async () => {
  for (const [i, machine] of ['one', 'two', 'one'].entries()) {
    const source = i === 1 ? 'codex' : 'claude-code'
    const builder = new StatsBuilder(2026, 'UTC')
    builder.setCoverage(source, { from: '2026-01-01', to: '2026-01-01' })
    builder.add({ source, sessionKey: String(i), ts: Date.UTC(2026, 0, 1), kind: 'prompt' })
    await writeStatsFile(join(home, i + '.json'), { ...createStatsFile(builder.result(), 'test'), machine, machines: [machine] })
  }
  const result = cli('--stats', '0.json,1.json', '--stats', '2.json', '--out', 'nested/site')
  expect(result.status, result.stderr).toBe(0)
  const book = await injected('nested/site')
  expect(book).toMatchObject({
    kind: 'yearwoven.yearbook', schemaVersion: 1, stats: { sessions: 3 },
    meta: { machines: 2, year: 2026, timeZone: 'UTC', sources: ['claude-code', 'codex'] },
  })
  expect(book).not.toHaveProperty('enrichment')
})

test('build defaults to the matching collect file and announces it', async () => {
  const year = defaultYear()
  const file = createStatsFile(new StatsBuilder(year, 'UTC').result(), 'test')
  const dir = join(home, 'yearwoven', String(year))
  await mkdir(dir, { recursive: true })
  const path = join(dir, 'stats.' + file.machine + '.json')
  await writeStatsFile(path, file)
  const result = cli('--out', 'default')
  expect(result.status, result.stderr).toBe(0)
  expect(result.stderr).not.toContain(home)
  expect(result.stderr).toContain(`~/yearwoven/${year}/stats.${file.machine}.json`)
  expect((await injected('default')).meta.year).toBe(year)
})

test('build explains how to collect missing stats', () => {
  for (const args of [['--year', '1999'], ['--stats', 'missing.json']]) {
    const result = cli(...args)
    expect(result.status).toBe(1)
    if (args[0] === '--year') {
      expect(result.stderr).toContain('run yearwoven collect --year 1999 first')
    } else {
      expect(result.stderr).toContain('Check the --stats path')
      expect(result.stderr).toContain('run yearwoven collect --out')
    }
    expect(result.stderr).toContain(args[1])
    expect(result.stderr).not.toContain('ENOENT')
  }
})

test('build rejects help tokens in a required value position', () => {
  for (const flag of ['-h', '--help']) {
    const result = cli('--out', flag)
    expect(result.status).toBe(2)
    expect(result.stderr).toContain('Missing value for --out')
    expect(result.stdout).toBe('')
  }
})

test('screenshots explains how to install missing pngquant', () => {
  const result = spawnSync(process.execPath, ['scripts/screenshots.mjs'], {
    encoding: 'utf8', env: { ...process.env, PATH: home, HOME: home, USERPROFILE: home },
  })
  expect(result.status).toBe(1)
  expect(result.stderr).toMatch(/install pngquant/i)
  expect(result.stderr).not.toContain('ENOENT')
})

test('bad input does not print private JSON or write a story', async () => {
  await writeFile(join(home, 'bad.json'), 'private-data')
  for (const flag of ['--stats', '--yearbook']) {
    const result = cli(flag, 'bad.json', '--out', 'bad')
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('bad.json')
    expect(result.stderr).not.toContain('private-data')
  }
  await writeFile(join(home, 'bad.json'), '{"kind":"yearwoven.stats"}')
  expect(cli('--yearbook', 'bad.json', '--out', 'bad').status).toBe(1)
  expect(cli('--yearbook', 'bad.json', '--stats', 'a,b').status).toBe(2)
  expect(cli('--stats', 'a,,b').status).toBe(2)
  await expect(readFile(join(home, 'bad/index.html'))).rejects.toMatchObject({ code: 'ENOENT' })
})

test('source builds resolve the repo viewer, bundled builds require a sibling template with one marker', async () => {
  const yearbook = resolve('fixtures/yearbook.synthetic.json')
  await buildStory({ stats: [], yearbook, out: join(home, 'source'), open: false, host: '127.0.0.1', port: 4173 })
  expect((await injected('source')).kind).toBe('yearwoven.yearbook')
  await copyFile(join(home, 'bin/cli.mjs'), join(home, 'cli.mjs'))
  for (const template of [undefined, 'no marker', '__YEARBOOK____YEARBOOK__']) {
    if (template) await writeFile(join(home, 'viewer.html'), template)
    const result = spawnSync(process.execPath, ['cli.mjs', 'build', '--yearbook', yearbook], {
      cwd: home, encoding: 'utf8',
    })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('run pnpm build')
  }
})

test('bare invocation collects, serves despite a missing opener, and stops on Ctrl-C', async () => {
  const child = spawn(process.execPath, ['bin/cli.mjs'], {
    cwd: home, env: { ...process.env, HOME: home, USERPROFILE: home, PATH: home },
  })
  let stderr = ''
  child.stderr.on('data', data => { stderr += data })
  const exit = once(child, 'exit')
  try {
    const url = await Promise.race([
      once(child.stdout, 'data').then(([data]) => String(data).trim()),
      exit.then(() => { throw new Error(stderr) }),
    ])
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
    expect((await fetch(url)).status).toBe(200)
    expect((await injected('yearwoven-out')).meta.year).toBe(defaultYear())
    child.kill('SIGINT')
    expect(await exit).toEqual([0, null])
    expect(stderr).toContain(`Viewer running (PID ${child.pid}). Stop it with: kill ${child.pid}`)
    expect(stderr).toContain('Could not open a browser')
  } finally {
    if (child.exitCode === null) child.kill()
  }
})

test.each([
  ['127.0.0.0', true], ['127.42.0.1', true], ['127.255.255.255', true],
  ['::1', true], ['localhost', true],
  ['::ffff:127.0.0.1', true], ['::ffff:7f2a:1', true], ['::ffff:192.0.2.1', false],
  ['127.example.com', false], ['128.0.0.0', false], ['192.168.1.2', false],
  ['100.64.0.1', false], ['::', false], ['::ffff:0.0.0.0', false], ['0.0.0.0', false],
] as const)('isLoopback(%s) returns %s', (host, expected) => {
  expect(isLoopback(host)).toBe(expected)
})

async function supportsBind(host: string) {
  const probe = createServer()
  try {
    probe.listen(0, host)
    await once(probe, 'listening')
    return true
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'EAFNOSUPPORT' || code === 'EPROTONOSUPPORT' || code === 'EADDRNOTAVAIL') return false
    throw error
  } finally {
    probe.close()
  }
}

test.for([
  ['::', true], ['0.0.0.0', true], ['::ffff:0.0.0.0', true],
  ['::ffff:127.0.0.1', false], ['::1', false], ['127.0.0.1', false], ['localhost', false],
] as const)('build --open --host %s sets network warning to %s', async ([host, expected], { skip }) => {
  if (host.includes(':') && !await supportsBind(host)) return skip('IPv6 bind unavailable')
  await checkNetworkWarning(host, expected)
})

test('build --open sets network warning for a non-internal interface', async ({ skip }) => {
  const lan = Object.values(networkInterfaces()).flat().find(info => info?.family === 'IPv4' && !info.internal)
  if (!lan) return skip('No non-internal IPv4 interface')
  // Spawn errors can include the host in their arguments. Keep CI diagnostics private.
  try {
    await checkNetworkWarning(lan.address, true)
  } catch {
    throw new Error('Viewer failed to start or warn for a non-internal interface')
  }
})

async function checkNetworkWarning(host: string, expected: boolean) {
  const child = spawn(process.execPath, [
    'bin/cli.mjs', 'build', '--yearbook', resolve('fixtures/yearbook.synthetic.json'),
    '--out', 'preview', '--open', '--host', host,
  ], { cwd: home, env: { ...process.env, HOME: home, USERPROFILE: home, PATH: home }, timeout: 4000 })
  let stderr = ''
  child.stderr.on('data', data => { stderr += data })
  const closed = once(child, 'close')
  try {
    await Promise.race([
      once(child.stdout, 'data'),
      closed.then(() => { throw new Error('Viewer failed to start') }),
    ])
  } finally {
    child.kill('SIGINT')
    await closed
  }
  expect(stderr.includes('Viewer running')).toBe(true)
  expect(stderr.includes('reachable on your network')).toBe(expected)
}

test('server binds the requested host and serves index.html; 404 elsewhere; no directory listing', async ({ onTestFinished }) => {
  const root = join(home, 'public')
  await mkdir(join(root, 'assets'), { recursive: true })
  await writeFile(join(root, 'index.html'), 'story')
  const assets = { woff2: 'font/woff2', png: 'image/png', json: 'application/json', js: 'text/javascript', css: 'text/css' }
  await symlink(home, join(root, 'outside'), 'junction')
  const host = '127.0.0.1'
  const first = await serve(root, host, 0)
  onTestFinished(() => { first.server.close() })
  expect(first.server.address()).toMatchObject({ address: host })
  const { server, port } = await serve(root, host, first.port)
  onTestFinished(() => { server.close() })
  expect(port).toBeGreaterThan(first.port)
  expect(port).toBeLessThanOrEqual(first.port + 20)
  const url = 'http://' + host + ':' + port
  const response = await fetch(url)
  expect(await response.text()).toBe('story')
  const viewer = await readFile('dist/viewer.html', 'utf8')
  expect(response.headers.get('content-security-policy')).toBe(viewer.match(/Content-Security-Policy" content="([^"]+)"/)![1])
  expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  expect(response.headers.get('referrer-policy')).toBe('no-referrer')
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(response.headers.get('content-type')).toContain('text/html')
  for (const [extension, type] of Object.entries(assets)) {
    const path = 'assets/file.' + extension
    await writeFile(join(root, path), 'data')
    const head = await fetch(url + '/' + path + '?v=1', { method: 'HEAD' })
    expect(head.headers.get('content-type')).toContain(type)
    expect(await head.text()).toBe('')
  }
  expect((await fetch(url, { method: 'POST' })).status).toBe(405)
  // Send raw request targets so the client doesn't normalize away dot segments.
  for (const path of ['/missing', '/assets/', '/../bin/cli.mjs', '/%2e%2e%2fbin/cli.mjs',
    '/assets/../index.html', '//index.html', '/%2findex.html', '/%00', '/%', '/outside/bin/cli.mjs']) {
    const status = await new Promise((resolve, reject) => {
      request({ host, port, path }, res => {
        res.resume()
        resolve(res.statusCode)
      }).on('error', reject).end()
    })
    expect(status, path).toBe(404)
  }
})

test('server debug diagnostics hide home on filesystem errors', async ({ onTestFinished }) => {
  const { server, port } = await serve(home, '127.0.0.1', 0)
  onTestFinished(() => { server.close() })
  vi.stubEnv('HOME', home)
  vi.stubEnv('USERPROFILE', home)
  vi.stubEnv('YEARWOVEN_DEBUG', '1')
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    expect((await fetch('http://127.0.0.1:' + port + '/missing.png')).status).toBe(404)
    const message = String(log.mock.calls[0][0])
    expect(message).not.toContain(home)
    expect(message).toContain('~/missing.png')
  } finally {
    log.mockRestore()
    vi.unstubAllEnvs()
  }
})

test('server hides dotfiles and hidden directories', async ({ onTestFinished }) => {
  const root = join(home, 'site')
  await mkdir(join(root, '.hidden'), { recursive: true })
  await writeFile(join(root, '.env'), 'private')
  await writeFile(join(root, '.hidden/data.json'), '{}')
  await symlink(join(root, '.hidden'), join(root, 'alias'), 'junction')
  const { server, port } = await serve(root, '127.0.0.1', 0)
  onTestFinished(() => { server.close() })
  for (const path of ['/.env', '/%2eenv', '/.hidden/data.json', '/alias/data.json']) {
    const response = await fetch('http://127.0.0.1:' + port + path)
    expect.soft(response.status, path).toBe(404)
  }
})

test('build preserves existing custom output directory permissions', async () => {
  if (process.platform === 'win32') return
  const yearbook = resolve('fixtures/yearbook.synthetic.json')
  await mkdir(join(home, 'shared'))
  for (const out of ['.', 'shared']) {
    const root = join(home, out)
    await chmod(root, 0o750)
    expect(cli('--yearbook', yearbook, '--out', out).status).toBe(0)
    expect.soft((await stat(root)).mode & 0o777, out).toBe(0o750)
  }
  expect(cli('--yearbook', yearbook, '--out', 'new').status).toBe(0)
  expect((await stat(join(home, 'new'))).mode & 0o777).toBe(0o700)
})

test('build preserves an existing destination after a missing component and ..', async () => {
  if (process.platform === 'win32') return
  const root = join(home, 'shared-site')
  await mkdir(root)
  await chmod(root, 0o750)
  const result = cli('--yearbook', resolve('fixtures/yearbook.synthetic.json'), '--out', 'temp/../shared-site')
  expect(result.status).toBe(0)
  expect((await stat(root)).mode & 0o777).toBe(0o750)
  expect((await injected('shared-site')).kind).toBe('yearwoven.yearbook')
})

test('private builds and stats replace permissive files', async () => {
  if (process.platform === 'win32') return
  const root = join(home, 'permissive', 'yearwoven-out')
  const index = join(root, 'index.html')
  const path = join(home, 'permissive.json')
  await mkdir(root, { recursive: true })
  await chmod(root, 0o755)
  for (const file of [index, path]) {
    await writeFile(file, '')
    await chmod(file, 0o644)
  }
  await writeStatsFile(path, createStatsFile(new StatsBuilder(2026, 'UTC').result(), 'test'))
  expect(cli('--stats', path, '--out', root).status).toBe(0)
  expect.soft((await stat(root)).mode & 0o777).toBe(0o700)
  for (const file of [index, path]) expect.soft((await stat(file)).mode & 0o777).toBe(0o600)
})

test('import reconstructs badge names and rejects untrusted identifiers and numeric fields', async () => {
  const book = JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
  const path = join(home, 'foreign.json')
  const build = async () => {
    await writeFile(path, JSON.stringify(book))
    return cli('--yearbook', path, '--out', 'foreign').status
  }
  const bad = 'ops@example.com'
  const original = book.stats.badges[0].name
  book.stats.badges[0].name = bad
  expect(await build()).toBe(0)
  expect.soft((await injected('foreign')).stats.badges[0].name).toBe(original)
  for (const [object, key] of [[book.stats, 'sessions'], [book.stats.models[0], 'family'], [book.stats.badges[0], 'id'],
    [book.meta.sources, 0], [book.stats.growth.autonomy, 'early'], [book.stats.biggestDay, 'date']]) {
    const previous = object[key]
    object[key] = bad
    expect.soft(await build(), key).toBe(1)
    object[key] = previous
  }
})

test('server helper defaults to loopback even in a headless shell', async ({ onTestFinished }) => {
  const { server, address } = await serve(home, undefined, 0)
  onTestFinished(() => { server.close() })
  expect(address).toBe('127.0.0.1')
})

test('synced copies count as one machine in direct builds and saved merges', async () => {
  const builder = new StatsBuilder(2026, 'UTC')
  builder.add({ source: 'codex', sessionKey: 'same', ts: Date.UTC(2026, 0, 1), kind: 'prompt' })
  for (const machine of ['a', 'b']) {
    await writeStatsFile(join(home, machine + '.json'), {
      ...createStatsFile(builder.result(), 'test'), machine, machines: [machine],
    })
  }
  expect(cli('--stats', 'a.json,b.json', '--out', 'synced').status).toBe(0)
  expect.soft((await injected('synced')).meta.machines).toBe(1)
  const result = spawnSync(process.execPath, ['bin/cli.mjs', 'merge', 'a.json', 'b.json', '--out', 'merged.json'], { cwd: home })
  expect(result.status).toBe(0)
  expect(JSON.parse(await readFile(join(home, 'merged.json'), 'utf8')).machines).toEqual(['a'])
})

async function writeSyncedHistories() {
  for (const [name, machine, sessionKey] of [['ax', 'a', 'x'], ['bx', 'b', 'x'], ['by', 'b', 'y']]) {
    const builder = new StatsBuilder(2026, 'UTC')
    builder.add({ source: 'codex', sessionKey, ts: Date.UTC(2026, 0, 1), kind: 'prompt' })
    await writeStatsFile(join(home, name + '.json'), { ...createStatsFile(builder.result(), 'test', [machine]), machine })
  }
}

test('synced history prefers the unique contributor in every build and saved merge order', async () => {
  await writeSyncedHistories()
  for (const order of ['012', '021', '102', '120', '201', '210', '10']) {
    const files = [...order].map(i => ['ax.json', 'bx.json', 'by.json'][Number(i)])
    expect(cli('--stats', files.join(','), '--out', 'order' + order).status).toBe(0)
    const book = await injected('order' + order)
    expect.soft(book.meta.machines, order).toBe(1)
    expect(book.stats.prompts).toBe(files.length - 1)
    const out = 'order' + order + '.json'
    expect(spawnSync(process.execPath, ['bin/cli.mjs', 'merge', ...files, '--out', out], { cwd: home }).status).toBe(0)
    expect.soft(JSON.parse(await readFile(join(home, out), 'utf8')).machines, order).toEqual([files.length === 2 ? 'a' : 'b'])
  }
})

test('duplicating the only contributor’s history preserves one machine in builds and saved merges', async () => {
  await writeSyncedHistories()
  await copyFile(join(home, 'by.json'), join(home, 'by-copy.json'))
  const files = ['bx.json', 'ax.json', 'by.json', 'by-copy.json']
  expect(cli('--stats', files.join(','), '--out', 'repeated').status).toBe(0)
  const book = await injected('repeated')
  expect(book.stats.prompts).toBe(2)
  expect.soft(book.meta.machines).toBe(1)
  const fixture: Yearbook = JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
  book.enrichment = fixture.enrichment
  const scenes = buildViewModel(book, { mode: 'public', hiddenProjects: [], hiddenTopics: [], showCost: true })
  const topics = scenes.find(scene => scene.id === 'topTopics')
  expect(topics).toBeDefined()
  expect.soft(topics?.coverageNote).not.toBe(copy.localTopics)
  expect(spawnSync(process.execPath, ['bin/cli.mjs', 'merge', ...files, '--out', 'repeated.json'], { cwd: home }).status).toBe(0)
  expect(JSON.parse(await readFile(join(home, 'repeated.json'), 'utf8')).machines).toEqual(['b'])
})

test.each(['build', 'merge'])('%s rejects legacy Claude cache sessions before writing output', async command => {
  const b = new StatsBuilder(2026, 'UTC')
  const base = { source: 'claude-code', sessionKey: 'cache:2026-05-02', ts: Date.UTC(2026, 4, 2, 12) } as const
  b.add({ ...base, kind: 'tool' })
  await writeStatsFile(join(home, 'old.json'), createStatsFile(b.result(), 'test'))
  const current = new StatsBuilder(2026, 'UTC')
  current.add({ ...base, kind: 'tool', dailyTotal: true })
  await writeStatsFile(join(home, 'current.json'), createStatsFile(current.result(), 'test'))
  const result = command === 'build'
    ? cli('--stats', 'old.json', '--out', 'legacy-web')
    : spawnSync(process.execPath, ['bin/cli.mjs', 'merge', 'current.json', 'old.json', '--out', 'legacy.json'], {
      cwd: home, encoding: 'utf8', env: { ...process.env, HOME: home, YEARWOVEN_DEBUG: '' },
    })
  expect(result.status, result.stderr).toBe(1)
  expect(result.stderr.trim()).toBe('yearwoven: This stats file was written by an older yearwoven. Run collect again on that machine.')
  await expect(stat(join(home, command === 'build' ? 'legacy-web' : 'legacy.json'))).rejects.toMatchObject({ code: 'ENOENT' })
})

test('build --public strips private stats and enriched wording from the entire HTML', async () => {
  const project = 'zebrafrost-ledger', repo = 'mistquartz-repo', model = 'gpt-firglint-preview'
  const name = 'Lunafirth Vesper', email = 'vesper47@example.com'
  const keyword = 'amberwisp', topic = 'Coraldrift', sample = 'fern<"lark">&'
  await writeFile(join(home, '.gitconfig'), `[user]\nname = ${name}\nemail = ${email}\n`)
  const builder = new StatsBuilder(2026, 'UTC')
  const base = { source: 'codex', sessionKey: 'one', ts: Date.UTC(2026, 0, 1), project } as const
  builder.add({ ...base, kind: 'prompt', text: sample })
  for (const tool of [name, email, keyword, topic]) builder.add({ ...base, kind: 'tool', tool })
  builder.add({ ...base, kind: 'assistant', model, tokens: { input: 100, output: 20, cacheWrite: 0, cacheRead: 0 } })
  builder.add({ ...base, kind: 'commit', project: repo, commit: { key: 'abcdef123456', added: 5, deleted: 1 } })
  await writeStatsFile(join(home, 'hosting.json'), createStatsFile(builder.result(), 'test'))
  expect(cli('--stats', 'hosting.json', '--out', 'local').status).toBe(0)
  const book = await injected('local')
  expect(book.stats.projects.map(p => p.label)).toEqual(expect.arrayContaining([project, repo]))
  expect(book.stats.models[0].name).toBe(model)
  book.enrichment = {
    schemaVersion: 1, rapidFire: [], eras: [],
    topics: [{ label: topic, match: [keyword], category: 'Design', count: 1 }],
    title: { text: name, why: { public: keyword, reveal: email } },
    bigOne: { public: model, reveal: sample },
  }
  // Legacy yearbooks can carry empty counters for inactive sources.
  book.stats.cost.usd = 1
  Object.assign(book.stats.cost.bySource, { legacy: { quartzbramble: 0 } })
  await writeFile(join(home, 'enriched.json'), JSON.stringify({ ...book, samples: [sample] }))
  for (const [flag, file] of [['--stats', 'hosting.json'], ['--yearbook', 'enriched.json']]) {
    const result = cli('--public', flag, file, '--out', 'hosted')
    expect(result.status, result.stderr).toBe(0)
    expect(result.stderr).toMatch(/hosting.*review.*publishing/i)
    expect(result.stderr).not.toContain("Don't share")
    const html = await readFile(join(home, 'hosted/index.html'), 'utf8')
    for (const term of [project, repo, model, name, email, keyword, topic, sample, 'quartzbramble']) {
      const json = JSON.stringify(term).slice(1, -1)
      const escaped = term.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
      for (const value of [term, json, json.replaceAll('<', '\\u003c'), escaped])
        expect(html.includes(value), value).toBe(false)
    }
    const payload = JSON.stringify(await injected('hosted'))
    expect(payload).toContain('"GPT"')
    if (flag === '--yearbook') expect(payload).toContain('"Design"')
  }
  expect(cli('--help').stdout).toContain('--public')
})

test.each([true, false])('empty hosted story omits usage and pricing (assistant event %s)', async usage => {
  const builder = new StatsBuilder(2026, 'UTC')
  if (usage) builder.add({ source: 'codex', sessionKey: 'one', ts: Date.UTC(2026, 0, 2),
    kind: 'assistant', model: 'claude-fable-5-2', tokens: { input: 1234567, output: 4321, cacheRead: 0, cacheWrite: 0 } })
  await writeStatsFile(join(home, 'empty.json'), createStatsFile(builder.result(), 'test'))
  const result = cli('--public', '--stats', 'empty.json', '--out', 'empty')
  expect(result.status, result.stderr).toBe(0)
  const payload = await injected('empty')
  expect(payload).toMatchObject({ kind: 'yearwoven.public', scenes: [] })
  expect(JSON.stringify(payload)).not.toMatch(/1234567|4321|10\.049376|tokens|cost|usd|asOf/)
})

async function syntheticBook(): Promise<Yearbook> {
  return JSON.parse(await readFile('fixtures/yearbook.synthetic.json', 'utf8'))
}

test('hosted wording filters Git name parts and email handle but keeps ordinary prose', async () => {
  await writeFile(join(home, '.gitconfig'), '[user]\nname = Lunafirth Moon\nemail = vesperfog@example.com\n')
  const book = await syntheticBook()
  const e = book.enrichment!
  e.eras[0].label.public = 'Lunafirth built this'
  e.title = { text: 'A new chapter', why: { public: 'A gift for vesperfog', reveal: 'test' } }
  await writeFile(join(home, 'identity.json'), JSON.stringify(book))
  const result = cli('--public', '--yearbook', 'identity.json', '--out', 'identity')
  expect(result.status, result.stderr).toBe(0)
  const html = await readFile(join(home, 'identity/index.html'), 'utf8')
  for (const term of ['Lunafirth', 'vesperfog']) expect.soft(html.includes(term), term).toBe(false)
  const json = JSON.stringify(await injected('identity'))
  expect.soft(json.includes(copy.era(0))).toBe(true)
  expect.soft(json.includes(copy.why(book.stats))).toBe(true)
  await writeFile(join(home, '.gitconfig'), '[user]\nname = Zev Winter\nemail = work@example.com\n')
  e.title.text = 'Winter work with Zev'
  await writeFile(join(home, 'identity.json'), JSON.stringify(book))
  expect(cli('--public', '--yearbook', 'identity.json', '--out', 'identity').status).toBe(0)
  expect(JSON.stringify(await injected('identity'))).toContain(e.title.text)
})

test.each(['Lúmina', 'Lu\u0301mina', 'Lu\u030dmina'])('hosted wording filters Git name part %s', async name => {
  await writeFile(join(home, '.gitconfig'), '[user]\nname = ' + name + ' Moon\nemail = work@example.com\n')
  const book = await syntheticBook()
  const e = book.enrichment!
  e.title = { text: name.normalize('NFC') + ' built this',
    why: { public: name.normalize('NFD') + ' built this', reveal: 'test' } }
  await writeFile(join(home, 'identity.json'), JSON.stringify(book))
  const result = cli('--public', '--yearbook', 'identity.json', '--out', 'identity')
  expect(result.status, result.stderr).toBe(0)
  const json = JSON.stringify(await injected('identity'))
  expect.soft(json.includes(fallbackTitle(book.stats))).toBe(true)
  expect.soft(json.includes(copy.why(book.stats))).toBe(true)
  expect(json.includes('built this')).toBe(false)
})

test('hosted build needs Git only for renderable Public wording', async () => {
  const book = await syntheticBook()
  const run = async () => {
    await writeFile(join(home, 'generic.json'), JSON.stringify(book))
    return spawnSync(process.execPath, ['bin/cli.mjs', 'build', '--public', '--yearbook', 'generic.json'], {
      cwd: home, encoding: 'utf8', env: { ...process.env, PATH: '', HOME: home, USERPROFILE: home },
    })
  }
  book.enrichment = { schemaVersion: 1, topics: [], eras: [], rapidFire: [] }
  expect.soft((await run()).status).toBe(0)
  book.enrichment.bigOne = { public: 'It took {biggestDay.prompts} prompts', reveal: 'test' }
  expect.soft((await run()).status).toBe(0)
  book.stats.cost.unpriced.push('Lapisspark')
  book.enrichment.title = { text: 'Lapisspark', why: { public: '', reveal: 'test' } }
  expect.soft((await run()).status).toBe(0)
  book.enrichment.title.text = 'A new chapter'
  expect((await run()).stderr).toContain('Could not read Git identities for redaction')
  book.stats.sessions = book.stats.prompts = book.stats.commits.count = 0
  expect.soft((await run()).status).toBe(0)
})

test('build --public --no-cost omits all prices and pricing dates from the HTML', async () => {
  const book = await syntheticBook()
  Object.assign(book.stats.cost, { usd: 987654.321, asOf: '2098-03-17', byModel: { Novaquartz: 45678.91 } })
  book.stats.cost.bySource.codex = 87654.321
  book.enrichment!.title = { text: 'Spent ${prompts}', why: { public: 'A new chapter', reveal: 'test' } }
  book.enrichment!.topics[0].category = 'USD 91357.42'
  book.enrichment!.topics.push({ category: '2098-03-17', label: 'Seashell', match: [], count: 2 })
  await writeFile(join(home, 'priced.json'), JSON.stringify(book))
  const result = cli('--public', '--no-cost', '--yearbook', 'priced.json', '--out', 'free')
  expect(result.status, result.stderr).toBe(0)
  const html = await readFile(join(home, 'free/index.html'), 'utf8')
  for (const term of ['987654.321', '2098-03-17', '45678.91', '87654.321', '91357.42', '$987,654', '$0.01', 'Show cost'])
    expect.soft(html.includes(term), term).toBe(false)
  const json = JSON.stringify(await injected('free'))
  expect(json).not.toMatch(/"cost|usd|asOf|API list prices|\$/i)
  expect(json).toContain('"fuel"')
  expect(cli('--help').stdout).toContain('--no-cost')
  expect(cli('--no-cost', '--yearbook', 'priced.json').stderr).toContain('--no-cost requires --public')
})
