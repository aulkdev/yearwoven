import { expect, test } from 'vitest'
import { guardPublic } from '../../src/core/public-guard.js'

const ctx = { projectLabels: ['Secret_Side-Quest'], extraTerms: ['red-fox'] }

test.each([
  'SECRET_SIDE-QUEST', 'secret side quest', 'Secret-Side_Quest', 'secret  side quest',
  'secret\u200b_side-quest', 'Red Fox', 'Red–Fox', 'token=sample', '-----BEGIN PRIVATE KEY-----', 'hello@example.com', 'https://example.com',
  'www.example.org', 'example.net/foo', '/tmp/sample', '~/work', '../work', 'src/main.ts',
  'C:\\work\\project', '\\\\share\\folder', 'sk-test-12345678', 'ghp_abcdefghij',
  'mcp__private__read', 'mcp: private', '0123456789abcdef0123456789abcdef',
  'diagnosis', 'therapy', 'lawsuit', 'divorce', 'Salary', 'debts', 'pregnancy',
  'medication', 'clientele', 'employers',
])('rejects %s without echoing input', text => {
  const result = guardPublic(text, ctx)
  expect(result.ok).toBe(false)
  expect(JSON.stringify(result)).not.toContain(text)
})

test.each(['Frontend', 'Pets & animals', 'MCP tool', 'gpt-5.2'])('accepts %s', text => {
  expect(guardPublic(text, ctx)).toEqual({ ok: true })
})

test.each([
  'PaperKite rocks', 'paperkite', 'p-a-p-e-r kite', 'pаper-kite', 'PápérΚite',
  'myapp', 'My App', 'ＭｙＡｐｐ', 'myappify', 'AcmeSecretClient',
])('recognizes compacted and lookalike project names in %s', text => {
  const labels = ['paper-kite', 'my.app', 'acme-secret-client']
  expect(guardPublic(text, { projectLabels: labels, extraTerms: [] })).toEqual({ ok: false, reason: 'project' })
})

test('terms under five characters match whole tokens, longer terms match inside words', () => {
  const terms = { projectLabels: ['codex', 'ai', 'x'], extraTerms: ['day', 'red-fox'] }
  for (const text of ['We shipped codex all year', 'codexify', 'preCo-dexed', 'AI-powered', 'a_day!', 'x', 'infraREDfoxes'])
    expect(guardPublic(text, terms).ok, text).toBe(false)
  for (const text of ['today', 'explained'])
    expect(guardPublic(text, terms).ok, text).toBe(true)
})

test('recognizes common domains and explicit URLs while allowing Node.js', () => {
  for (const text of ['site.dev', 'site.ai', 'site.gg', 'site.sh', 'www.site.js', 'https://site.js'])
    expect(guardPublic(text, ctx).ok, text).toBe(false)
  expect(guardPublic('Node.js', ctx).ok).toBe(true)
})

// The pattern guard does not infer a spoken address from ordinary words.
test('documents the limit for obfuscated email', () => {
  expect(guardPublic('jane at corp dot com', ctx).ok).toBe(true)
})

test('symbol-only terms still match literally without matching every line', () => {
  const symbols = { projectLabels: ['', '🪁'], extraTerms: [] }
  expect(guardPublic('Flying 🪁', symbols).ok).toBe(false)
  expect(guardPublic('Flying', symbols).ok).toBe(true)
})
