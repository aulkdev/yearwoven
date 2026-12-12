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
