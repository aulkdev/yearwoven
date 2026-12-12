import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export async function makeClaudeCodeFixture(now = new Date(), corrupt = true) {
  const home = await mkdtemp(join(tmpdir(), 'yearwoven-'))
  const dir = join(home, '.claude')
  const project = join(dir, 'projects', 'sample')
  await mkdir(join(project, 'nested'), { recursive: true })
  const subagents = join(project, 'session-one', 'subagents')
  await mkdir(subagents, { recursive: true })

  const year = now.getFullYear()
  const recent = (daysAgo: number) => new Date(year, now.getMonth(), now.getDate() - daysAgo, 0, 15)
  const first = recent(12)
  const second = recent(2)
  const base = {
    sessionId: 'session-one', cwd: '/u/a/web', timestamp: first.toISOString(),
    accountUuid: 'private-account', organizationUuid: 'private-org',
  }
  const user = (content: unknown) => ({ ...base, type: 'user', message: { content } })
  const tool = { type: 'tool_use', name: 'Read', id: 'tool-1', input: 'private-input' }
  const assistant = {
    ...base, type: 'assistant',
    message: {
      id: 'msg-1', model: 'model-a',
      usage: { input_tokens: 10, output_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 5 },
      content: [tool],
    },
  }
  const lines = (...rows: unknown[]) => rows.map(row => JSON.stringify(row)).join('\n') + '\n'
  await writeFile(join(project, 'one.jsonl'), lines(
    { ...user('Please check this'), origin: { kind: 'human' } },
    assistant,
    { ...assistant, message: { ...assistant.message, content: [tool, { ...tool, id: 'tool-2', name: 'Edit' }] } },
    user([{ type: 'tool_result', content: 'private-result' }, { type: 'text', text: 'ignore' }]),
    { ...user('ignore'), isMeta: true },
    user('<command-name>/help</command-name>'),
    user('<local-command-stdout>ignore</local-command-stdout>'),
    { ...base, type: 'credential', value: 'private-credential' },
    { ...base, type: 'provider', value: 'private-provider' },
    { ...base, type: 'route', value: 'private-route' },
  ) + (corrupt ? '{private-corruption\n' : lines(user('first\u2028second\u2029third'))) + lines(
    user('[Request interrupted by user for tool use]'),
    user([{ type: 'text', text: '[Request interrupted by user]' }]),
    { ...user('Please process notification'), origin: { kind: 'task-notification' } },
    user('<task-notification>Please review</task-notification>'),
    { ...user('Please read summary'), isCompactSummary: true },
    user('  <command-message>Please run</command-message>'),
  ))
  await writeFile(join(subagents, 'agent.jsonl'), lines(
    { ...user('Please delegate'), isSidechain: true },
    {
      ...assistant, isSidechain: true,
      message: { ...assistant.message, id: 'msg-agent', content: [{ ...tool, id: 'tool-agent', name: 'Grep' }] },
    },
  ))
  await writeFile(join(project, 'nested', 'two.jsonl'), lines({
    ...user([{ type: 'text', text: 'Thanks' }]),
    sessionId: 'session-two', cwd: '/u/b/web', timestamp: second.toISOString(),
  }))

  const history = { project: '/u/c/archive', sessionId: 'session-old', display: 'Perfect work' }
  await writeFile(join(dir, 'history.jsonl'), lines(
    { ...history, timestamp: new Date(year, 1, 3, 23, 45).getTime() },
    { ...history, sessionId: base.sessionId, display: 'duplicate', timestamp: first.getTime() },
    { ...history, timestamp: new Date(year - 1, 11, 31, 23, 55).getTime() },
  ))

  const dates = [year + '-02-03', year + '-03-04', first.toLocaleDateString('sv-SE')]
  await writeFile(join(dir, 'stats-cache.json'), JSON.stringify({
    dailyActivity: dates.map(date => ({ date, messageCount: 90, sessionCount: 1, toolCallCount: 2 })),
    dailyModelTokens: dates.map(date => ({ date, tokensByModel: { 'model-a': 100 } })),
    modelUsage: {
      'model-a': { inputTokens: 240, outputTokens: 60, cacheCreationInputTokens: 450, cacheReadInputTokens: 1200 },
    },
    hourCounts: { 23: 123 },
  }))
  return { home, dir }
}
