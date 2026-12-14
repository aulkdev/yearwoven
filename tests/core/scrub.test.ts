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

test.each([
  'mkdir -p src/x', 'mkdir -p src/components', 'mkdir -p build', 'mkdir -p a/b/c',
  'mkdir -p -- src/x .cache', 'mkdir -p ./src/ _a/b-2 2logs a..b', 'mkdir -p src/a src/b && echo ok',
  'mkdir -p .cache/data', 'mkdir -p _src/a', 'mkdir -p 1234',
  '  mkdir\t-p\tsrc/x\t', 'mkdir -p src/x\r\nnext line', 'echo ok && mkdir -p src/x',
])('keeps %s', command => {
  expect(scrub(command)).toBe(command)
})

test.each([';', '&&', '||', '|'])('requires a standalone mkdir separator %s', separator => {
  const command = 'mkdir -p src/x'
  expect(scrub(command + ' ' + separator)).toBe(command + ' ' + separator)
  expect(scrub(command + ' ' + separator + ' tool -p plain')).toBe(command + ' ' + separator + ' tool «redacted»')
  expect(scrub(command + separator + ' echo done')).toBe('mkdir «redacted» echo done')
  expect(scrub(command + ' ' + separator + 'echo done')).toBe('mkdir «redacted» ' + separator + 'echo done')
})

test.each([
  '../x', 'src/../x', 'src/..', 'src/../', '/etc/x', '~/abc', '-etc', 'src/x=abc', 'src/$foo',
  '"abc def"', "'abc'", 'src/`cmd`', 'src/x&&', 'src/x;', 'src/x|cmd', 'src/x\\foo',
])('uses base redaction for mkdir -p %s', arg => {
  expect(scrub('mkdir -p ' + arg)).toBe('mkdir «redacted»')
})

test.each(['../x', '..', 'src/../x', 'name=value', '"a b"', '$foo', '-opt', 'src/b&&cmd'])(
  'rejects the entire mkdir exemption when a later argument is %s', arg => {
    expect(scrub('mkdir -p src/a ' + arg)).toBe('mkdir «redacted» ' + arg)
  })

test('mkdir never suppresses independent checks', () => {
  expect(scrub('mkdir -p src/Demo', { redact: ['Demo'] })).toBe('mkdir -p src/«redacted»')
  expect(scrub('mkdir -p ghp_example')).toBe('mkdir -p «redacted»')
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

test('uses the base phone rule for dates followed by digits', () => {
  expect(scrub('2026-12-12 42 commits')).toBe('«redacted» commits')
  expect(scrub('2026-12-12 415-555-0101')).toBe('«redacted»')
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

test.each([
  ['Pass: tests completed', 'Pass: «redacted» completed'],
  ['Pass: build succeeded', 'Pass: «redacted» succeeded'],
  ['Pass: test hunter22', 'Pass: «redacted» hunter22'],
  ['pass: build Secret123', 'pass: «redacted» Secret123'],
  ['Pass: tests passwordX', 'Pass: «redacted» passwordX'],
  ['Pass: check abc', 'Pass: «redacted» abc'],
  ['Pass: tests passed hunter22', 'Pass: «redacted» passed hunter22'],
  ['Pass: tests passed!!', 'Pass: «redacted» passed!!'],
  ['Pass: tests', 'Pass: «redacted»'],
  ['PASS: CHECKS GREEN!', 'PASS: «redacted» GREEN!'],
  ['Pass: lint ok.', 'Pass: «redacted» ok.'],
  ['Pass: typecheck done  ', 'Pass: «redacted» done  '],
  ['Pass: test passed\nnext line', 'Pass: «redacted» passed\nnext line'],
  ['log\r\n  Pass: tests\nnext', 'log\r\n  Pass: «redacted»\nnext'],
  ['Pass: test password=\nhunter2', 'Pass: «redacted» password=\n«redacted»'],
])('uses base assignment redaction in %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})

test.each(['cp', 'mv', 'cd', 'install', 'rsync', 'ln', 'notmkdir', 'tool mkdir', 'MKDIR'])(
  'does not exempt relative paths for %s', command => {
    expect(scrub(command + ' -p a/b/c')).toBe(command + ' «redacted»')
  })

test.each([
  ['-p my/secret', '«redacted»'],
  ['tool -p correct/horse', 'tool «redacted»'],
  ['tool -p src/components', 'tool «redacted»'],
  ['tool -p src/x; echo done', 'tool «redacted» echo done'],
  ['Use `tool -p src/x` before building', 'Use `tool «redacted» before building'],
  ['tool -p src/x&& echo done', 'tool «redacted» echo done'],
  ['mkdir -P src/x', 'mkdir «redacted»'],
  ['mkdir -p\nsrc/x', 'mkdir «redacted»'],
  ['mkdir --password src/x', 'mkdir «redacted»'],
  ['ssh -p 2222 host', 'ssh «redacted» host'],
])('redacts separated values in %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})

const home = ['', 'home', 'demo'].join('/')
const windowsHome = ['C:', 'Users', 'Test'].join('\\')

test.each(['mysql', 'mariadb'])('handles shell spelling and short long-form passwords for %s', client => {
  const cmd = client + ' -u demo '
  for (const arg of ['-pAb3', '"-"pAb3', '--password=x', '--password=Ab3', '--password="Ab3"', '--password="a b c"']) {
    expect.soft(scrub(cmd + arg), arg).toBe(cmd + '«redacted»')
  }
  expect.soft(scrub(cmd + '-p --token demo')).toBe(cmd + '«redacted»')
  expect.soft(scrub(cmd + '-p --protocol TCP')).toBe(cmd + '«redacted» TCP')
  for (const redirect of ['2>&1', '0<&3', '&>log']) {
    expect.soft(scrub(cmd + redirect + ' -pAb3')).toBe(cmd + redirect + ' «redacted»')
  }
  for (const arg of ['-p', '--password=', '--password=""', '-P3306', '--protocol TCP']) {
    expect.soft(scrub(cmd + arg)).toBe(cmd + arg)
  }
})

test.each([
  'docker run --name=mysql -p3306:3306 mysql',
  'docker run --name="mariadb" -p3306:3306 mariadb',
  'docker run --name mysql -p3306:3306 mysql',
])('keeps database names used as option operands in %s', command => {
  expect(scrub(command)).toBe(command)
})

test.each([
  [String.raw`ssh host "mysql -u demo -p\"<Ab3\""`, 'ssh host "mysql -u demo «redacted»'],
  ['mysql -u demo -p${PW:->Ab3}', 'mysql -u demo «redacted»'],
  ['mariadb -u demo -p${PW:->Ab3}', 'mariadb -u demo «redacted»'],
  ['mysql --password=x && echo done', 'mysql «redacted»'],
  ["Here's mysql -u demo -pAb3", "Here's mysql -u demo «redacted»"],
  ['mariadb -udemo "-pAb3"', 'mariadb -udemo «redacted»'],
  ['mariadb -u "demo; user" -pX', 'mariadb -u "demo; user" «redacted»'],
  ['mysql -u demo -pAb3 < ./run.sql', 'mysql -u demo «redacted»'],
  ['mariadb --user=demo -p"Ab3" < ./run.sql', 'mariadb --user=demo «redacted»'],
  ['mysql -p"ab cd"', 'mysql «redacted»'],
  ['mysql -p12; echo done', 'mysql «redacted»'],
  ['mysql -pabc\\ def -pSECRET', 'mysql «redacted»'],
  ['ssh demo-name mysql -pAb3', 'ssh demo-name mysql «redacted»'],
  ['ssh host mysql -p2222', 'ssh host mysql «redacted»'],
  ['mysql -p"2222"more', 'mysql «redacted»'],
  ['mysql -pabc1', 'mysql «redacted»'],
  ['mysql -pAb3 < ./run.sql', 'mysql «redacted»'],
  ['mysql -u demo -p"Ab3" < ./run.sql', 'mysql -u demo «redacted»'],
  ['mysql -p123456', 'mysql «redacted»'],
  ['mysql -p"123456"', 'mysql «redacted»'],
  ['mysql -p12', 'mysql «redacted»'],
])('redacts ambiguous attached passwords in %s', (command, expected) => {
  expect(scrub(command)).toBe(expected)
  expect(scrub('Review ' + home + '/Docs ' + command)).toBe('Review «redacted»')
})

// Fail closed: on a line that mentions a database client, any attached -p is
// masked, even another tool's port. Other lines are left alone.
test('limits database password redaction to lines that mention a client', () => {
  expect(scrub('mysql -pX; echo done\r\nssh -p22')).toBe('mysql «redacted»\r\nssh -p22')
  expect(scrub('mysql -P3306\nssh -p22')).toBe('mysql -P3306\nssh -p22')
  for (const op of [';', '&&', '||', '|', '&'])
    expect(scrub('mysql -P3306 ' + op + ' ssh -p22')).toBe('mysql -P3306 ' + op + ' ssh «redacted»')
})

// A find flag may be a mysql option on a client line, so it is masked too.
test.each([
  ['find . | mysql -print0', 'find . | mysql «redacted»'],
  ['find . -exec mysql -print0', 'find . -exec mysql «redacted»'],
  ['find . -name mysql -prune', 'find . -name mysql «redacted»'],
])('find flags on a client line are masked: %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})

test('chained credential flags are each rescanned', () => {
  expect(scrub('mysql -p --token --secret "Demo Pass"')).toBe('mysql «redacted»')
  expect(scrub('tool --token --secret "Demo Pass"')).toBe('tool «redacted»')
})

test.each(['\u2028', '\u2029'])('a Unicode line separator bounds the client line (%j)', sep => {
  expect(scrub('ssh -p22 host' + sep + 'mysql -P3306')).toBe('ssh -p22 host' + sep + 'mysql -P3306')
})

test.each([
  ['docker login -p "abc --token " && docker login -p "DemoPass7"', 'docker login «redacted» && docker login «redacted»'],
  ['docker run --name=${USER}-mysql image sh -c "mysql -pAb3"', 'docker run --name=${USER}-mysql image sh -c "mysql «redacted»'],
  ['find . -name "$USER-mysql" -exec sh -c "mysql -pAb3" \\;', 'find . -name "$USER-mysql" -exec sh -c "mysql «redacted»'],
  ['find . -name "$USER-mysql" -print0 | sort -z', 'find . -name "$USER-mysql" «redacted»'],
])('quoted values and variable names cannot hide a later password: %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})

test.each([
  'tool -p a/b', 'mkdir -p "a b"', 'mkdir -p -- ../x', '-pS3cretPass!',
  'tool -p123456', 'tool -pabc', 'ssh -p123456', 'ssh -p2222',
  'Run find ./src -print0', 'find . -print', 'find . -p123456',
  'find . -type f -print', 'find . -name "*.ts" -print0', 'find . -print; echo done',
  'ssh -v -p2222 host', 'ssh -p22; echo done', 'ssh -vv -i demo -p2222&& echo done',
  'ssh -o BatchMode=yes -p22 | cat', 'ssh -o "BatchMode=yes" -p2222 host',
  'tool -v -p2222;', 'ssh -v -p2222secret', 'ssh -v -p2222"more"',
  'ssh -v -p"2222"more', 'ssh -v -p2222"more stuff"',
])('matches base for %s and hides it in a home tail', command => {
  expect(scrub(command)).toBe(command)
  expect(scrub('Review ' + home + '/Docs ' + command)).toBe('Review «redacted»')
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

test.each([
  ['Please credit Demo Sample Surname here', ['Sample Surname', 'Demo Sample'], 'Please credit «redacted» here'],
  ['Demo Demo Demo', ['Demo Demo'], '«redacted»'],
  ['Review changes by Local Author today', ['Local Author'], 'Review changes by «redacted» today'],
  ['Linked Synthetic', ['Linked Synthetic'], '«redacted»'],
] as const)('covers supplied identities including overlaps in %s', (input, redact, expected) => {
  expect(scrub(input, { redact })).toBe(expected)
})

test.each(['"', "'"])('redacts through the closing %s of a bare home and the rest of the line', quote => {
  expect(scrub('Please use ' + quote + home + quote + ' then edit src/components'))
    .toBe('Please use «redacted»')
})

test('keeps apostrophes inside a double-quoted home private', () => {
  expect(scrub('Use "' + home + " O'Example" + '" then edit src/x')).toBe('Use «redacted»')
})

test('covers adjacent bare homes in a path list', () => {
  expect(scrub('PATH=' + home + ':' + home + ' van der Example')).toBe('PATH=«redacted»')
  expect(scrub('PATH=' + home + ';' + windowsHome + ' van der Example')).toBe('PATH=«redacted»')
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

test.each([(home + '/bin:').repeat(500), ('"' + home + '/bin":').repeat(400)])(
  'bounds scanning while covering nested homes in long path list %#', entries => {
    const input = 'PATH=' + entries + home + ' van der Example/bin'
    expectBoundedScan(input, 'PATH=«redacted»')
  })

test('bounds scanning of repeated flags and commands', () => {
  const escaped = 'mysql ' + '-pabc\\ '.repeat(128)
  expectBoundedScan(escaped, 'mysql «redacted»')
  expect(scrub('Review ' + home + '/Docs ' + escaped)).toBe('Review «redacted»')
  expectBoundedScan('PATH=' + (home + '/bin:').repeat(500), 'PATH=«redacted»')
  expectBoundedScan('mkdir -p src/x; '.repeat(500), 'mkdir «redacted» '.repeat(500))
})

function expectBoundedScan(input: string, expected: string) {
  // Count matched characters instead of timing a shared CI worker.
  const exec = RegExp.prototype.exec
  let matched = 0
  const spy = vi.spyOn(RegExp.prototype, 'exec').mockImplementation(function (this: RegExp, text) {
    const result = exec.call(this, text)
    if (text?.length === 1) matched++
    if (text && text !== input && input.startsWith(text)) matched += text.length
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

const demoHome = ['C:', 'Users', 'Demo'].join('\\')

// Synthetic PR #11 review probes. Exact cfce189 outputs except where home
// tails now hide more. The digest samples only the first line of a login.
test.each([
  ['User: demo Pass: tEsTs', 'User: demo Pass: «redacted»'],
  ['Review /Users/' + 'Demo User/Docs mysql -p123456', 'Review «redacted»'],
  ['Review /Users/' + 'Demo User/Docs mysql -p"123456"', 'Review «redacted»'],
  ['PATH=' + home + '/bin:/home/' + 'Test van der Example/bin', 'PATH=«redacted»'],
  ['Review ' + windowsHome + '\\OneDrive - Example Corp\\Payroll.xlsx', 'Review «redacted»'],
  ['Review ' + home + '/my private project/build.key', 'Review «redacted»'],
  ['Phone: 0800-12-12 345', 'Phone: «redacted»'],
  ['Please use "' + home + '" then edit src/components', 'Please use «redacted»'],
  ['mkdir -p src/x; echo done', 'mkdir «redacted» echo done'],
  ['Use `mkdir -p src/x` before building', 'Use `mkdir «redacted» before building'],
  ['mkdir -p src/x&& echo done', 'mkdir «redacted» echo done'],
  ["Get-Item '" + windowsHome.replace('Test', "O''Connor") + "\\Payroll.xlsx'", 'Get-Item «redacted»'],
  ['Open "/home/' + 'Demo User"/Payroll.xlsx today', 'Open «redacted»'],
  ['cd ' + home + '/docs && cat src/x', 'cd «redacted»'],
  ['cd ' + home + '/docs; cat src/x', 'cd «redacted»'],
  ['Tel. 0800-12-12 345', 'Tel. «redacted»'],
  ['Review ' + home + '/OneDrive - Example Corp/Payroll Jane Smith.xlsx', 'Review «redacted»'],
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
  ['mkdir -p src/x&&REDISCLI_AUTH=DummyValue redis-cli ping', 'mkdir «redacted» redis-cli ping'],
  ['mkdir -p src/x&&USER=DemoOnly make', 'mkdir «redacted» make'],
  ['mkdir -p src/x;PIN=1472 tool', 'mkdir «redacted» tool'],
  ['Pass:  tEsTs\nUsername: demo', 'Pass:  «redacted»\nUsername: demo'],
  ['Pass:  tEsTs', 'Pass:  «redacted»'],
  ['{"phone":"0800-12-12 345"}', '{"phone":"«redacted»"}'],
  ['Please call 0800-12-12 345 tomorrow', 'Please call «redacted» tomorrow'],
  ['Phone no. 0800-12-12 345', 'Phone no. «redacted»'],
])('preserves or strengthens base redaction for %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})

test.each([
  ['docker login -u mysql -p DemoPass7', 'docker login -u mysql «redacted»'],
  ['docker login --username mariadb -p "Demo Pass"', 'docker login --username mariadb «redacted»'],
  ['docker login -u demo-mariadb -p DemoPass7', 'docker login -u demo-mariadb «redacted»'],
  ['docker login -u mysql-backup -p DemoPass7', 'docker login -u mysql-backup «redacted»'],
])('a username that names a database client keeps the password check: %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})

test('a port mapping on a client line is not a password', () => {
  const input = 'docker run --name=dev-mysql -p3306:3306 mysql:8 && echo ready'
  expect(scrub(input)).toBe(input)
})

// Over-masking is the accepted cost: any attached -p on a client line goes.
test.each([
  ['find . -name mysql -print0', 'find . -name mysql «redacted»'],
  ['find . -iname "*mysql" -print0 | sort -z', 'find . -iname "*mysql" «redacted»'],
  ['find . -name db-mariadb -print0', 'find . -name db-mariadb «redacted»'],
])('find flags on a line that names a client are masked: %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})

test('a bare prompt never exposes a following credential', () => {
  expect(scrub('mysql -u demo -p --token demo')).toBe('mysql -u demo «redacted»')
  // Ambiguous: a value that looks like a flag is masked too.
  expect(scrub('mysql -u demo -p --protocol TCP')).toBe('mysql -u demo «redacted» TCP')
  expect(scrub('docker login -u demo -p --DemoPass7')).toBe('docker login -u demo «redacted»')
  expect(scrub('find . -name x -exec mysql -pAb3 \;')).toBe('find . -name x -exec mysql «redacted»')
})

test.each([
  ['find . -name x;mysql -pX', 'find . -name x;mysql «redacted»'],
  ['find . -iname x|mariadb -pAb3', 'find . -iname x|mariadb «redacted»'],
  ['docker run --name=$(mysql -pAb3 -N) image', 'docker run --name=$(mysql «redacted»'],
])('a naming operand stops at shell operators: %s', (input, expected) => {
  expect(scrub(input)).toBe(expected)
})
