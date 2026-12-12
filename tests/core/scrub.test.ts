import { expect, test } from 'vitest'
import { scrub } from '../../src/core/scrub.js'

test.each([
  'person+tag@example.com', 'https://user:pass@example.com/private', 'www.example.com/foo',
  '/home/' + 'someone/docs', '/tmp/report', 'C:\\work\\doc', '~/docs', '$HOME/hidden', '\\\\server\\share\\x',
  'sk-proj-ABC123', 'ghp_abc123', 'xoxb-123-456-abc', 'a'.repeat(32), 'Zy5+'.repeat(12) + '==',
  '192.0.2.1', '2001:db8::1', '1:2::3:4', '::1', 'fe80::abcd:1234', '::ffff:192.0.2.2',
  '+1 (415) 555-0101', '123456789', 'eyJabc.def.ghi', 'AKIA' + '1'.repeat(16),
  '-----BEGIN PRIVATE KEY-----\nfixture\n-----END PRIVATE KEY-----',
])('scrubs %s', value => {
  expect(scrub('before ' + value + ' after')).toBe('before «redacted» after')
})

test('redacts assignment values and literal identities', () => {
  const clean = scrub('password=alpha token=beta SECRET = "two words" api_key=delta A+B', { redact: ['a+b'] })
  expect(clean).not.toMatch(/alpha|beta|two|words|delta|A\+B/)
  expect(clean.match(/«redacted»/g)).toHaveLength(5)
  expect(scrub("password=don'tshare")).toBe('password=«redacted»')
  expect(scrub('Keep the 2026 activity report')).toBe('Keep the 2026 activity report')
})

test('overlapping patterns never leave a credential fragment or alter the marker', () => {
  for (const value of [
    'sk-123456789xyz', '123456789' + 'x'.repeat(30), 'x'.repeat(20) + '/+abcDEfgHIJKL',
    '-----BEGIN PRIVATE KEY-----\ntoken=one\n-----END PRIVATE KEY-----',
    '2001:db8:0:1::1', 'AKIA' + '1234567890ABCDEF',
  ]) expect(scrub(value, { redact: ['red'] })).toBe('«redacted»')
  expect(scrub('Connect to 2001:db8::1.')).toBe('Connect to «redacted».')
  expect(scrub('Use "C:\\work files\\private"')).not.toContain('private')
  expect(scrub('password=\'a,b c\'')).toBe('password=«redacted»')
})

test.each([
  'fix task-14 review findings', 'risk-free desk_top mask-image ask_user', 'éghp_example 2sk-value',
  '10:15:30', 'a::b', '2026-12-12 10:00', '2026-12-12T10:15:30Z',
  '/finish-feature', '"/finish-feature"', 'data:/plain/text',
  'src/core/very-long-relative-path/to/file.ts', 'very_long_snake_case_identifier_for_testing',
  'another-very-long-kebab-case-identifier', 'pass: the test',
])('preserves %s', value => {
  expect(scrub(value)).toBe(value)
})

test.each(['sk-a\u200bbc123', 'person＠example.com', '/etc', '/work/private', 'ghp_real123', 'sk-real123'])(
  'redacts the entire normalized value %s', value => expect(scrub(value)).toBe('«redacted»'))

test.each([
  ['pi', 'Pipeline api'], ['dev', 'development'], ['user', 'users'], ['admin', 'administrator'],
  ['ubuntu', 'ubuntu_build'], ['root', 'uproot'], ['pi', 'πpi pié pi2'],
])('only redacts standalone %s', (term, prose) => {
  expect(scrub(prose + ' (' + term.toUpperCase() + ')', { redact: [term] })).toBe(prose + ' («redacted»)')
})

test.each(['SECRET_KEY', 'PRIVATE_KEY', 'ACCESS_KEY', 'passwd', 'pwd', 'DB_PASS', 'APP_ACCESS_TOKEN_V2'])(
  'redacts %s assignments', key => {
    expect(scrub(key + '=hunter2xyz')).toBe(key + '=«redacted»')
  })

test.each(['Authorization: Basic YWJjOg==', 'Authorization: Bearer abc1234', '--token abc1234',
  '--password "short word"', '-p abc1234', 'C:\\Users\\Jane Doe\\Invoices\\taxes.pdf', '/Users/' + 'Jane Doe/Work/ClientApp', '/Users/' + 'Jane/Work Files/ClientApp'])(
  'redacts credential or home continuation %s', value => {
    expect(scrub('Check ' + value)).toMatch(/^Check .*«redacted»$/)
    expect(scrub('Check ' + value)).not.toMatch(/Doe|YWJj|abc1234|short word/)
  })

test.each(['mkdir -p src/x', 'mkdir -p src/components', 'mkdir -p build', 'tool -p src/components'])('keeps %s', command => {
  expect(scrub(command)).toBe(command)
})

test('keeps prose and relative paths after a home path', () => {
  expect(scrub('/home/' + 'someone/docs then edit src/x')).toBe('«redacted» then edit src/x')
  expect(scrub('C:\\Users\\Jane\\docs and /tmp/data remain')).toBe('«redacted» and «redacted» remain')
})

test('keeps prose after split home paths without exposing names', () => {
  expect(scrub('/Users/' + 'Jane Mary Doe/Private then edit src/x')).toBe('«redacted» then edit src/x')
  expect(scrub('/Users/' + 'Jane Doe/Work Files/ClientApp and /tmp/data remain')).toBe('«redacted» and «redacted» remain')
})

test('keeps Pass status prose', () => {
  expect(scrub('Pass: tests completed')).toBe('Pass: tests completed')
  expect(scrub('Pass: build succeeded')).toBe('Pass: build succeeded')
})

test('separates ISO dates from counts and phone numbers', () => {
  expect(scrub('2026-12-12 42 commits')).toBe('2026-12-12 42 commits')
  expect(scrub('2026-12-12 415-555-0101')).toBe('2026-12-12 «redacted»')
})

test.each(['-p abc1234', '-p S!mple', '-p "two words"', '--password plain'])(
  'keeps credentials private in %s', value => expect(scrub(value)).toBe('«redacted»'))

test.each(['Pass: hunter2', 'Pass: plain', 'Pass: test', 'pass=plain', 'password: plain'])(
  'keeps assignment values private in %s', value => expect(scrub(value)).toMatch(/[:=] ?«redacted»$/))
