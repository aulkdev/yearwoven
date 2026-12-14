import { expect, test, vi } from 'vitest'
import { scrub } from '../../src/core/scrub.js'

test.each([
  'person+tag@example.com', 'https://user:pass@example.com/private', 'www.example.com/foo',
  '/tmp/report', 'C:\\work\\doc', '~/docs', '$HOME/hidden', '\\\\server\\share\\x',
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

test.each(['mkdir -p src/x', 'mkdir -p src/components', 'mkdir -p build', 'mkdir -p a/b/c'])('keeps %s', command => {
  expect(scrub(command)).toBe(command)
})

test('redacts prose and relative paths after a home path', () => {
  expect(scrub('before /home/' + 'someone/docs after')).toBe('before «redacted»')
  expect(scrub('/home/' + 'someone/docs then edit src/x')).toBe('«redacted»')
  expect(scrub('C:\\Users\\Jane\\docs and /tmp/data remain')).toBe('«redacted»')
})

test('redacts the line after split home paths', () => {
  expect(scrub('/Users/' + 'Jane Mary Doe/Private then edit src/x')).toBe('«redacted»')
  expect(scrub('/Users/' + 'Jane Doe/Work Files/ClientApp and /tmp/data remain')).toBe('«redacted»')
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

test.each([
  ['cd /Users/' + 'Jane van der Berg/Work then edit src/x', 'cd «redacted»'],
  ['/Users/' + 'Jane Doe some notes /x', '«redacted»'],
  ['/Users/' + 'Jane Doe', '«redacted»'],
  ['/Users/' + 'Jane Doe\r\nnext line /x', '«redacted»\r\nnext line /x'],
  ['C:\\Users\\Ana de la Cruz\\Docs later', '«redacted»'],
  ['/home/' + 'jan ten Have/x later', '«redacted»'],
  ['/Users/' + 'jane/Library/Application Support/x', '«redacted»'],
  ['/Users/' + 'Jane Doe/home/' + 'jan later', '«redacted»'],
])('redacts the full home name in %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})

test.each(['Pass: test hunter22', 'pass: build Secret123', 'Pass: tests passwordX', 'Pass: check abc',
  'Pass: tests passed hunter22', 'Pass: tests passed!!'])('redacts the complete ambiguous value in %s', input => {
  expect(scrub(input)).toBe(input.slice(0, 6) + '«redacted»')
})

test.each(['Pass: tests', 'PASS: CHECKS GREEN!', 'Pass: lint ok.', 'Pass: typecheck done  ',
  'Pass: test passed\nnext line'])('keeps complete status %s', input => {
  expect(scrub(input)).toBe(input)
})

test.each(['cp', 'mv', 'cd', 'install', 'rsync', 'ln'])('keeps relative paths for %s', command => {
  expect(scrub(command + ' -p a/b/c')).toBe(command + ' -p a/b/c')
})

test.each([
  ['-p my/secret', '«redacted»'],
  ['tool -p a/b', 'tool «redacted»'],
  ['tool -p correct/horse', 'tool «redacted»'],
  ['tool -p src/components', 'tool «redacted»'],
  ['-pS3cretPass!', '«redacted»'],
  ['mysql -pabc1', 'mysql «redacted»'],
  ['mysql -pAb3 < ./run.sql', 'mysql «redacted» < ./run.sql'],
  ['ssh -p2222', 'ssh -p2222'],
  ['tool -pabc', 'tool -pabc'],
])('handles short flags in %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})

test('keeps scanning assignments inside ambiguous Pass lines', () => {
  expect(scrub('Pass: test password=\nhunter2')).toBe('Pass: «redacted»\n«redacted»')
})

test('redacts attached quoted passwords with spaces', () => {
  expect(scrub('mysql -p"ab cd"')).toBe('mysql «redacted»')
})

test('limits Pass status to a whole logical line', () => {
  expect(scrub('User: demo Pass: tEsTs')).toBe('User: demo Pass: «redacted»')
  expect(scrub('log\r\n  Pass: tests\nnext')).toBe('log\r\n  Pass: tests\nnext')
})

const home = ['', 'home', 'demo'].join('/')
const windowsHome = ['C:', 'Users', 'Test'].join('\\')

test.each(['mysql -p123456', 'mysql -p"123456"', 'tool -p123456', 'mysql -p12'])(
  'hides numeric passwords in %s', command => {
    expect(scrub(command)).toBe(command.split(' ')[0] + ' «redacted»')
    expect(scrub('Review ' + home + '/Docs ' + command)).toBe('Review «redacted»')
    expect(scrub('ssh -p123456')).toBe('ssh -p123456')
  })

test.each([
  ['', 'home', 'Test van der Example', 'bin'].join('/'),
  ['C:', 'Users', 'Test van der Example', 'bin'].join('\\'),
])('covers a second home in a path list ending with %s', second => {
  expect(scrub('PATH=' + home + '/bin:' + second)).toBe('PATH=«redacted»')
})

test.each([
  windowsHome + '\\OneDrive - Example Corp\\Payroll.xlsx',
  home + '/my private project/build.key',
])('hides ambiguous directory continuations in %s', path => {
  expect(scrub('Review ' + path + ' then edit src/x')).toBe('Review «redacted»')
})

test.each(['Phone:', 'mobile:', 'Tel:', 'Tel.', 'Ph.', 'Phone', 'Mobile', 'Fax', 'fAX:', 'pH.'])('prioritizes %s over date-shaped phone digits', label => {
  expect(scrub(label + ' 0800-12-12 345')).toBe(label + ' «redacted»')
})

test('merges overlapping repository and global identities', () => {
  const redact = ['Sample Surname', 'Demo Sample']
  expect(scrub('Please credit Demo Sample Surname here', { redact })).toBe('Please credit «redacted» here')
})

test.each(['"', "'"])('redacts through the closing %s of a bare home and the rest of the line', quote => {
  expect(scrub('Please use ' + quote + home + quote + ' then edit src/components'))
    .toBe('Please use «redacted»')
})

test('keeps find print actions only in command context', () => {
  expect(scrub('Run find ./src -print0')).toBe('Run find ./src -print0')
  expect(scrub('find . -print')).toBe('find . -print')
  expect(scrub('find . | mysql -print0')).toBe('find . | mysql «redacted»')
  expect(scrub('find . -p123456')).toBe('find . «redacted»')
})

test.each(['mkdir -p src/x; echo done', 'Use `mkdir -p src/x` before building', 'mkdir -p src/x&& echo done'])(
  'keeps mkdir delimiters in %s', input => {
    expect(scrub(input)).toBe(input)
    expect(scrub(input.replace('mkdir', 'tool'))).not.toContain('src/x')
  })

test('keeps passwords private in commands launched by find', () => {
  expect(scrub('find . -exec mysql -print0')).toBe('find . -exec mysql «redacted»')
})

test('keeps apostrophes inside a double-quoted home private', () => {
  expect(scrub('Use "' + home + " O'Example" + '" then edit src/x')).toBe('Use «redacted»')
})

test('covers adjacent bare homes in a path list', () => {
  expect(scrub('PATH=' + home + ':' + home + ' van der Example')).toBe('PATH=«redacted»')
  expect(scrub('PATH=' + home + ';' + windowsHome + ' van der Example')).toBe('PATH=«redacted»')
})

test('keeps short numeric passwords private at shell boundaries', () => {
  expect(scrub('mysql -p12; echo done')).not.toContain('12')
})

test('keeps doubled apostrophes inside PowerShell home paths private', () => {
  const path = windowsHome.replace('Test', "O''Connor")
  expect(scrub("Get-Item '" + path + "\\Payroll.xlsx'")).toBe('Get-Item «redacted»')
  expect(scrub("Get-Item '" + path + " Smith' today")).toBe('Get-Item «redacted»')
})

test.each([
  '"/home/' + 'Demo User"/Payroll.xlsx',
  "'" + windowsHome + "'\\Payroll.xlsx",
  '"' + home + '"/"Pay Roll.xlsx"',
  '"' + windowsHome + '"\\"Pay Roll.xlsx"',
  '"' + home + '"/Pay\\ Roll.xlsx',
  '"' + home + '"-private/Payroll.xlsx',
  '"' + home + '/docs && cat src/x"',
])('covers the entire quoted home argument in %s', path => {
  expect(scrub('Open ' + path + ' today')).toBe('Open «redacted»')
})

test.each(['&&', '||', '|', ';'])('redacts commands after the shell operator %s following a home path', operator => {
  const next = ' ' + operator + ' cat src/x'
  expect(scrub('cd ' + home + '/docs' + next)).toBe('cd «redacted»')
  expect(scrub('cd ' + home + '/my private project/docs' + next)).toBe('cd «redacted»')
})

test.each(['ssh -v -p2222 host', 'ssh -p22; echo done', 'ssh -vv -i demo -p2222&& echo done',
  'ssh -o BatchMode=yes -p22 | cat'])('preserves numeric SSH ports in %s', command => {
  expect(scrub(command)).toBe(command)
})

test.each(['tool -v -p2222;', 'ssh host mysql -p2222', 'ssh -v -p2222secret', 'ssh -v -p2222"more"'])(
  'keeps ambiguous port-like values private in %s', command => {
    expect(scrub(command)).not.toMatch(/2222|secret|more/)
  })

test.each([(home + '/bin:').repeat(500), ('"' + home + '/bin":').repeat(400)])(
  'bounds scanning while covering nested homes in long path list %#', entries => {
    const input = 'PATH=' + entries + home + ' van der Example/bin'
    expectBoundedScan(input, 'PATH=«redacted»')
  })

test('bounds scanning of repeated password flags inside one escaped argument', () => {
  expectBoundedScan('mysql ' + '-pabc\\ '.repeat(128), 'mysql «redacted»')
  expect(scrub('mysql -pabc\\ def -pSECRET')).toBe('mysql «redacted» «redacted»')
})

function expectBoundedScan(input: string, expected: string) {
  // Count matched characters instead of timing a shared CI worker.
  const exec = RegExp.prototype.exec
  let matched = 0
  const spy = vi.spyOn(RegExp.prototype, 'exec').mockImplementation(function (this: RegExp, text) {
    const result = exec.call(this, text)
    if (text?.length === 1) matched++
    if (text === input && result) matched += result[0].length
    return result
  })
  let output
  try {
    output = scrub(input)
  } finally {
    spy.mockRestore()
  }
  expect(output).toBe(expected)
  expect(matched).toBeLessThan(input.length * 10)
}

test('keeps shell operators inside path components private', () => {
  expect(scrub('cd ' + home + '/"docs && cat src/x" today')).toBe('cd «redacted»')
  expect(scrub('cd ' + home + '/Project A; Corp/Payroll.xlsx today')).toBe('cd «redacted»')
  expect(scrub('cd ' + home + '/docs later && cat src/x')).toBe('cd «redacted»')
})

test('keeps ambiguous directories after a quoted home prefix private', () => {
  expect(scrub('Open "' + home + '"/my private project/Payroll.xlsx today')).toBe('Open «redacted»')
})

test.each(['ssh -v -p"2222"more', 'ssh -v -p2222"more stuff"', 'mysql -p"2222"more'])(
  'hides the entire mixed argument in %s', input => {
    expect(scrub(input)).toBe(input.slice(0, input.indexOf('-p')) + '«redacted»')
  })

const demoHome = ['C:', 'Users', 'Demo'].join('\\')

test.each([
  ['Review ' + demoHome + '\\OneDrive - Demo Corp && cat src/x', 'Review «redacted»'],
  ['Review ' + home + '/Payroll Jane Smith.xlsx || cat src/x', 'Review «redacted»'],
  ['Copy-Item "' + demoHome + '\\" "' + windowsHome + " O'Connor\\Payroll.xlsx\"", 'Copy-Item «redacted»'],
  ['Use `' + home + '/docs` before running tests', 'Use «redacted»'],
  ['Use `' + home + '/docs` then edit src/x', 'Use «redacted»'],
  ['cd ' + home + '/docs && mysql -pAb3 < ./run.sql', 'cd «redacted»'],
  ['cd ' + home + '/docs && echo Tel. 0800-12-12 345 > logs/contact', 'cd «redacted»'],
  ['Review file://' + home + '/docs then edit src/x', 'Review «redacted»'],
  ['Review file:///C:/Users/' + 'Demo/docs then edit src/x', 'Review «redacted»'],
  ['Review ' + home + '/docs && cat src/x\r\nnext line', 'Review «redacted»\r\nnext line'],
])('redacts the rest of the home path line in %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})
