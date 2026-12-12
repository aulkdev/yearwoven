import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export async function makeCodexFixture(corrupt = true) {
  const home = await mkdtemp(join(tmpdir(), 'yearwoven-'))
  const dir = join(home, '.codex')
  async function rollout(day: string, file: string, ...rows: unknown[]) {
    const path = join(dir, 'sessions', day)
    await mkdir(path, { recursive: true })
    await writeFile(join(path, file + '.jsonl'), rows.map(row =>
      typeof row === 'string' ? row : JSON.stringify(row)).join('\n') + '\n')
  }

  const now = new Date(2026, 5, 1, 12).toISOString()
  const before = new Date(2025, 11, 31, 23).toISOString()
  const after = new Date(2026, 0, 1, 1).toISOString()
  const row = (type: string, payload: unknown, timestamp = now) => ({ type, timestamp, payload })
  const meta = (id: string, cwd: string, extra = {}, timestamp = now) => row('session_meta', {
    id, timestamp, cwd, originator: 'codex-tui', source: 'cli',
    creator_user_id: 'private-creator', creator_account_id: 'private-account', ...extra,
  }, timestamp)
  const event = (type: string, fields = {}, timestamp = now) => row('event_msg', { type, ...fields }, timestamp)
  const user = (message: string, ts = now) => event('user_message', { message }, ts)
  const completed = (text: string) => event('item_completed', {
    item: { type: 'UserMessage', content: [{ type: 'text', text, text_elements: [] }] },
  })
  const message = (role: string, text: string) => row('response_item', {
    type: 'message', role, content: [{ type: 'input_text', text }],
  })
  const context = (model: string, ts = now) => row('turn_context', {
    model, cwd: '/private-context', user_instructions: 'private-instructions',
  }, ts)
  const usage = (input_tokens: number, cached_input_tokens: number, output_tokens: number, ts = now) =>
    event('token_count', { info: {
      total_token_usage: { input_tokens, cached_input_tokens, output_tokens, reasoning_output_tokens: 1 },
      last_token_usage: { input_tokens: 999 },
    } }, ts)

  await rollout('2026/06/01', 'rollout-main',
    meta('session-one', '/u/a/web'), context('model-a'),
    message('user', 'Please check this'), user('Please check this'),
    event('token_count', { info: null }), usage(100, 70, 5), usage(100, 70, 5),
    corrupt ? '{private-corruption' : user('first\u2028second\u2029third'),
    row('response_item', { type: 'function_call', name: 'exec_command', arguments: 'private-args' }),
    row('response_item', { type: 'function_call_output', output: 'private-output' }),
    row('response_item', { type: 'custom_tool_call', name: 'apply_patch', input: 'private-input' }),
    row('response_item', { type: 'web_search_call', action: 'private-query' }),
    row('response_item', { type: 'tool_search_call', arguments: 'private-tools' }),
    context('model-b'), usage(90, 50, 3), usage(96, 53, 4),
    message('system', 'private-system'), message('developer', 'private-developer'),
    message('user', '<environment_context>private-env</environment_context>'),
    message('user', '# AGENTS.md instructions for private-location'),
    user('  <user_instructions>private-rules</user_instructions>'),
    completed('<environment_context>private-env</environment_context>'),
    user('<subagent_notification>private-agent</subagent_notification>'),
    row('compacted', { message: 'private-summary', replacement_history: [user('private-replay')] }),
    event('context_compacted'), user('Another language model started to solve this problem. private-summary'),
    event('entered_review_mode'), user('private-review'), event('exited_review_mode'),
    message('user', 'Thanks'), completed('Thanks'),
    event('turn_aborted', { reason: 'interrupted' }), message('user', '<turn_aborted>private-abort</turn_aborted>'),
  )
  await rollout('2026/06/01', 'rollout-agent',
    meta('child', '/u/a/web', { parent_thread_id: 'session-one', agent_path: 'private-agent' }),
    meta('session-one', '/u/a/web'),
    event('task_started', { turn_id: 'root', root_turn_id: 'root' }),
    completed('private-replay'), event('turn_aborted'),
    row('response_item', { type: 'function_call', name: 'private-replayed-call' }),
    event('task_started', { turn_id: 'nested', root_turn_id: 'root' }),
    user('private-spawn'), row('response_item', { type: 'function_call', name: 'read' }),
    context('model-c'), usage(5, 2, 1),
  )
  await rollout('2025/12/25', 'rollout-crossing',
    meta('crossing', '/u/b/archive', { originator: 'codex_cli_rs' }, before), context('model-d', before),
    user('private-old', before), usage(50, 20, 4, before), user('Perfect', after), usage(60, 25, 6, after),
  )
  for (const day of ['2025/12/24', '2025/11/30', '2027/01/01'])
    await rollout(day, 'rollout-outside', meta('outside', '/private-outside', {}, day), user('private-outside', day))
  async function addTurns(originator: string, source: string, ...triggers: (string | undefined)[]) {
    await rollout('2026/06/01', 'rollout-turns',
      meta('turns', '/u/a/turns', { originator, source }),
      ...triggers.flatMap((turn_trigger, i) => [
        event('task_started', { turn_id: String(i), root_turn_id: String(i), turn_attribution: { turn_trigger } }),
        i === 0 ? completed('Please check turn zero') : user('Thanks for turn ' + i),
        row('response_item', { type: 'function_call', name: 'read' }),
        usage(10 * (i + 1), 0, i + 1),
      ]),
    )
  }
  return { home, dir, addTurns }
}
