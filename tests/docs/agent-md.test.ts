import { readFileSync } from 'node:fs'
import { notices, packageOf } from '../../scripts/notices.mjs'
import { expect, test } from 'vitest'
import { parseArgs } from '../../src/cli/args.js'

const runner = /^(?:npx -y github:aulkdev\/yearwoven|node \S*\/dist\/cli\.mjs)\s+/

test.each(['AGENT.md', 'skills/yearwoven/SKILL.md'])('%s examples parse with the CLI', file => {
  const doc = readFileSync(file, 'utf8')
  const commands = new Set<string>()
  const flags = new Set<string>()
  for (const [, block] of doc.matchAll(/^ *```[^\n]*\n([\s\S]*?)^ *``` *\r?$/gm)) {
    for (const line of block.split('\n').map(line => line.trim())) {
      if (!/^(?:npx|node)\b/.test(line)) continue
      expect(line).toMatch(runner)
      const args = line.replace(runner, '').split(/\s+/)
      commands.add(parseArgs(args).command)
      for (const arg of args) if (arg.startsWith('--')) flags.add(arg)
    }
  }
  expect(commands).toEqual(new Set(['collect', 'merge', 'digest', 'apply', 'build']))
  for (const flag of ['--out', '--host', '--port']) expect(flags).toContain(flag)
})

test('AGENT.md mentions raw log directories only in its never-read rule', () => {
  const doc = readFileSync('AGENT.md', 'utf8')
  const rule = doc.match(/^## Never do\n\n(- Never read .*)$/m)?.[1] ?? ''
  expect(rule).toContain('~/.claude')
  expect(rule).toContain('~/.codex')
  expect(doc.replace(rule, '')).not.toMatch(/~\/\.(claude|codex)/i)
})

test.each(['AGENT.md', 'skills/yearwoven/SKILL.md'])('%s keeps remote viewers private', file => {
  const doc = readFileSync(file, 'utf8')
  expect(doc).toContain('ssh -L 4173:localhost:4173 <host>')
  expect(doc).toMatch(/explicit yes/i)
  expect(doc).toMatch(/never use .?--show-terms/i)
})

test.each(['README.md', 'AGENT.md', 'skills/yearwoven/SKILL.md'])('%s pins the example year', file => {
  const lines = readFileSync(file, 'utf8').split('\n').filter(line => /^\s*(npx|node) .*yearwoven|^\s*node dist\/cli\.mjs/.test(line))
  for (const line of lines) expect(line, line).toContain('--year 2026')
})

test('documents per-repo Git identity and the automatic Personal mapping', () => {
  expect.soft(readFileSync('AGENT.md', 'utf8')).toContain('--git-email')
  expect.soft(readFileSync('ENRICHMENT.md', 'utf8')).not.toMatch(/viewer.*Personal/i)
})

test('each distributed file carries the notices for the packages it bundles', () => {
  const entities = readFileSync('node_modules/entities/LICENSE', 'utf8').trim().split('\n')[0]
  for (const file of ['dist/cli.mjs', 'dist/viewer.html', 'THIRD_PARTY_NOTICES.md']) {
    const text = readFileSync(file, 'utf8')
    expect.soft(text.includes(entities), file).toBe(true)
    expect.soft(text.includes('Arjun Barrett'), file).toBe(false)
  }
  expect(readFileSync('dist/viewer.html', 'utf8')).toContain('SIL Open Font License')
})

test('notices pick bundled packages and fail on one without a section', () => {
  expect(packageOf('/r/node_modules/.pnpm/entities@6.0.1/node_modules/entities/dist/esm/decode.js')).toBe('entities')
  expect(packageOf('C:\\r\\node_modules\\@scope\\pkg\\index.js')).toBe('@scope/pkg')
  expect(packageOf('/r/src/core/scrub.ts')).toBeUndefined()
  expect(notices(['/r/src/cli/index.ts'])).toBe('')
  const text = notices(['/r/node_modules/entities/lib/decode.js', '/r/node_modules/entities/lib/escape.js'])
  expect(text.match(/^## /gm)).toEqual(['## '])
  expect(text).toContain('## entities')
  expect(() => notices(['/r/node_modules/left-pad/index.js'])).toThrow(/no section for left-pad/)
})

test('AGENT.md explains the ZIP fallback when Git identity lookup fails', () => {
  const guide = readFileSync('AGENT.md', 'utf8').split('## 3.')[0]
  expect(guide).toMatch(/digest.*merg.*apply.*local Git identity lookup/i)
  expect(guide).toMatch(/stats-only.*build --year 2026 --stats stats.json/i)
})
