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
  for (const flag of ['--out', '--host', '--import', '--port']) expect(flags).toContain(flag)
})

test('AGENT.md mentions raw log directories only in its never-read rule', () => {
  const doc = readFileSync('AGENT.md', 'utf8')
  const rule = doc.match(/^## Never do\n\n(- Never read .*)$/m)?.[1] ?? ''
  expect(rule).toContain('~/.claude')
  expect(rule).toContain('~/.codex')
  expect(doc.replace(rule, '')).not.toMatch(/~\/\.(claude|codex)/i)
})
