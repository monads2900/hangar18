import type { SessionMessage } from '@anthropic-ai/claude-agent-sdk';
import { expect, it } from 'vitest';
import { sessionsDir, toRows } from '../chats.js';

const message = (type: 'user' | 'assistant', content: unknown, flags = {}) =>
  ({
    type,
    uuid: '',
    session_id: '',
    parent_tool_use_id: null,
    parent_agent_id: null,
    message: { content },
    ...flags,
  }) as SessionMessage;

it('finds the sessions folder Claude Code uses for a project', () => {
  expect(sessionsDir('/Users/me/Sites/my.app')).toMatch(/\/\.claude\/projects\/-Users-me-Sites-my-app$/);
});

it('turns messages into chat rows', () => {
  const rows = toRows(
    [
      message('user', 'Summary of what came before', { is_meta: true, isCompactSummary: true }),
      message('user', 'Caveat: hidden', { is_meta: true }),
      message('user', 'Fix the typo'),
      message('assistant', [
        { type: 'thinking', thinking: '' },
        { type: 'text', text: 'On it.' },
        {
          type: 'tool_use',
          id: 't1',
          name: 'Edit',
          input: { file_path: '/repo/src/a.ts', old_string: 'teh', new_string: 'the\nend' },
        },
        { type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'npm test' } },
      ]),
      message('user', [
        { type: 'tool_result', tool_use_id: 't1', content: 'ok' },
        { type: 'tool_result', tool_use_id: 't2', content: [{ type: 'text', text: '1 failed' }], is_error: true },
      ]),
    ],
    '/repo',
  );
  expect(rows).toEqual([
    {
      type: 'tool',
      verb: 'Summary',
      target: 'of the conversation before this point',
      note: '',
      details: 'Summary of what came before',
      diff: false,
      error: false,
    },
    { type: 'user', text: 'Fix the typo' },
    { type: 'assistant', text: 'On it.' },
    {
      type: 'tool',
      verb: 'Edit',
      target: 'src/a.ts',
      note: '+2 −1',
      details: '- teh\n+ the\n+ end',
      diff: true,
      error: false,
    },
    {
      type: 'tool',
      verb: 'Ran',
      target: 'npm test',
      note: '',
      details: '$ npm test\n\n1 failed',
      diff: false,
      error: true,
    },
  ]);
});

it('cuts long tool output', () => {
  const output = Array.from({ length: 250 }, (_, i) => `line ${i}`).join('\n');
  const [row] = toRows(
    [
      message('assistant', [{ type: 'tool_use', id: 't', name: 'Grep', input: { pattern: 'x' } }]),
      message('user', [{ type: 'tool_result', tool_use_id: 't', content: output }]),
    ],
    '/repo',
  );
  expect(row).toMatchObject({ verb: 'Searched', target: 'x' });
  expect(row?.type === 'tool' && row.details.endsWith('line 199\n… 50 more lines')).toBe(true);
});
