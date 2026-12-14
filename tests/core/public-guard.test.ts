import { expect, test } from 'vitest'
import { guardPublic, mentions } from '../../src/core/public-guard.js'

const ctx = { projectLabels: ['Zinnia_Side-Quest'], extraTerms: ['red-fox'] }

test.each([
  'ZINNIA_SIDE-QUEST', 'zinnia side quest', 'Zinnia-Side_Quest', 'zinnia  side quest',
  'zinnia\u200b_side-quest', 'Red Fox', 'Red–Fox', 'token=sample', '-----BEGIN PRIVATE KEY-----', 'hello@example.com', 'https://example.com',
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
  'myquux', 'My Quux', 'ＭｙＱｕｕｘ', 'myquuxify', 'AcmeSecretClient',
])('recognizes compacted and lookalike project names in %s', text => {
  const labels = ['paper-kite', 'my.quux', 'acme-secret-client']
  expect(guardPublic(text, { projectLabels: labels, extraTerms: [] })).toEqual({ ok: false, reason: 'project' })
})

test('terms under five characters match whole tokens, longer terms match inside words', () => {
  const terms = { projectLabels: ['codex', 'qx', 'x'], extraTerms: ['day', 'red-fox'] }
  for (const text of ['We shipped codex all year', 'codexify', 'preCo-dexed', 'QX-powered', 'a_day!', 'x', 'infraREDfoxes'])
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

test('complete labels always match, with opt-in diagnostic terms', () => {
  const projectLabels = ['my.app', 'AI', 'CodeReview', 'APIClientTools', 'text-editor', 'web_app/docs', 'ZinniaTools']
  const terms: string[] = []
  for (const text of ['My app', 'AI', 'Code review', 'Text editor', 'Web app docs'])
    expect(guardPublic(text, { projectLabels, extraTerms: [] }).ok, text).toBe(false)
  expect(guardPublic('Zinnia tools', { projectLabels, extraTerms: [] }, term => terms.push(term))).toEqual({ ok: false, reason: 'project' })
  expect(terms).toEqual(['ZinniaTools'])
  expect(guardPublic('Code review', { projectLabels, extraTerms: ['CodeReview'] }).ok).toBe(false)
})

test('distinctive project words and whole compounds are private in both modes', () => {
  const projectLabels = ['zorblax-engine', 'BlueGarden', 'Zo-RB']
  for (const text of ['Zorblax work', 'Shipping zorblax', 'The BlueGarden Builder', 'blue garden', 'ZoRB work']) {
    expect.soft(guardPublic(text, { projectLabels, extraTerms: [] }).ok, text).toBe(false)
    expect.soft(mentions(text, projectLabels), text).toBe(true)
  }
  expect(mentions('garden and zorblaxes', projectLabels)).toBe(false)
})

test.each([
  ['青空帳簿', '今年は青空帳簿を作った'],
  ['そら', 'ことしそらを作った'],
  ['ソラ', 'ソラを作った'],
  ['하늘', '오늘하늘을'],
  ['Blue & Bird', 'Blue &#38; Bird'],
  ['Blue & Bird', 'Blue &#x26; Bird'],
  ['Blue & Bird', 'Blue &amp; Bird'],
  ['Blue &amp; Bird', 'Blue & Bird'],
  ['Café', 'Caf&eacute;'],
])('rejects project %s in continuous or entity-escaped text %s', (label, text) => {
  expect(guardPublic(text, { projectLabels: [label], extraTerms: [] })).toEqual({ ok: false, reason: 'project' })
})

test.each([
  ['Ｚｙｌｏ', '今年はZyloを作った'],
  ['Zylo', '今年Zylo项目'],
  ['Blue &amp;amp; Bird', 'Blue & Bird'],
  ['Blue & Bird', 'Blue &amp;amp;amp; Bird'],
  ['かぎ', 'うさぎのかき\u3099'],
  ['강', '강을 건너다'],
])('rejects project %s in %s', (label, text) => {
  expect(guardPublic(text, { projectLabels: [label], extraTerms: [] })).toEqual({ ok: false, reason: 'project' })
})

test.each([
  ['Zylo', 'Zylophone'],
  ['かき', 'うさぎのかぎ'],
  ['가', '강을 건너다'],
])('keeps distinct wording with project %s in %s', (label, text) => {
  expect(guardPublic(text, { projectLabels: [label], extraTerms: [] }).ok).toBe(true)
})
