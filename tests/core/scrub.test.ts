import { expect, test } from 'vitest'
import { scrub } from '../../src/core/scrub.js'

test.each([
  'person+tag@example.com', 'https://user:pass@example.com/private', 'www.example.com/foo',
  '/home/' + 'someone/docs', '/tmp/report', 'C:\\work\\doc', '~/docs', '$HOME/hidden', '\\\\server\\share\\x',
  'sk-proj-ABC123', 'ghp_abc123', 'xoxb-123-456-abc', 'a'.repeat(32), 'Zy5+'.repeat(12) + '==',
  '192.0.2.1', '2001:db8::1', '::1', 'fe80::abcd:1234', '::ffff:192.0.2.2',
  '+1 (415) 555-0101', '123456789', 'eyJabc.def.ghi', 'AKIA' + '1'.repeat(16),
  '-----BEGIN PRIVATE KEY-----\nfixture\n-----END PRIVATE KEY-----',
])('scrubs %s', value => {
  expect(scrub('before ' + value + ' after')).toBe('before «redacted» after')
})

test('redacts assignment values and literal identities', () => {
  const clean = scrub('password=alpha token=beta SECRET = "two words" api_key=delta A+B', { redact: ['a+b'] })
  expect(clean).not.toMatch(/alpha|beta|two|words|delta|A\+B/)
  expect(clean.match(/«redacted»/g)).toHaveLength(5)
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
