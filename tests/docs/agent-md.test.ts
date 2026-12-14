import { readFileSync } from 'node:fs'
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

test('the fflate license ships with the distribution', () => {
  const license = readFileSync('node_modules/fflate/LICENSE', 'utf8').trim()
  for (const file of ['dist/cli.mjs', 'dist/viewer.html', 'THIRD_PARTY_NOTICES.md'])
    expect(readFileSync(file, 'utf8').includes(license), file).toBe(true)
})

test('AGENT.md explains the ZIP fallback when Git identity lookup fails', () => {
  const guide = readFileSync('AGENT.md', 'utf8').split('## 3.')[0]
  expect(guide).toMatch(/digest.*merg.*apply.*local Git identity lookup/i)
  expect(guide).toMatch(/stats-only.*build --year 2026 --stats stats.json/i)
})
