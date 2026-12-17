import { homedir } from 'node:os';
import { join } from 'node:path';
import { listSessions, query } from '@anthropic-ai/claude-agent-sdk';
import { expect, it, vi } from 'vitest';
import { answerApproval, isRunning, listChats, sendPrompt, stopChat } from '../chats.js';

// No real Claude Code: each run is a fake that starts, waits until the test lets it go on, then ends.
vi.mock('@anthropic-ai/claude-agent-sdk', async (original) => ({
  ...(await original<object>()),
  query: vi.fn(),
  listSessions: vi.fn(),
}));

const fakeRun = (end: object[]) => {
  let goOn = () => {};
  const held = new Promise<void>((resolve) => {
    goOn = resolve;
  });
  const messages = async function* () {
    yield { type: 'system', subtype: 'init' };
    await held;
    yield* end;
  };
  const run = Object.assign(messages(), { interrupt: vi.fn(async () => goOn()) });
  vi.mocked(query).mockReturnValueOnce(run as never);
  return { run, goOn };
};

const ended = () => new Promise((resolve) => setTimeout(resolve, 10));

const failed = (result: string) => [{ type: 'result', subtype: 'success', is_error: true, result }];

const chatOf = async (id: string) => {
  vi.mocked(listSessions).mockResolvedValueOnce([{ sessionId: id, summary: 'A chat', lastModified: 1 }] as never);
  return (await listChats('/work/app'))[0];
};

const errorOf = async (id: string) => (await chatOf(id))?.error;

/** Claude Code asking to run `npm test`, with its suggestion for not asking again. */
const askToTest = () => {
  const canUseTool = vi.mocked(query).mock.lastCall?.[0].options?.canUseTool;
  return canUseTool?.(
    'Bash',
    { command: 'npm test' },
    {
      signal: new AbortController().signal,
      suggestions: [
        {
          type: 'addRules',
          rules: [{ toolName: 'Bash', ruleContent: 'npm test:*' }],
          behavior: 'allow',
          destination: 'localSettings',
        },
      ],
      title: 'Claude wants to run npm test',
      toolUseID: 'tool-1',
    },
  );
};

it('runs a new chat in the project folder with the installed Claude Code until it ends', async () => {
  const { goOn } = fakeRun([{ type: 'result', subtype: 'success', is_error: false, result: 'Done' }]);
  const onChange = vi.fn();
  await sendPrompt('/work/app', 'chat-1', true, 'Add search', onChange);
  expect(vi.mocked(query).mock.lastCall?.[0]).toMatchObject({
    prompt: 'Add search',
    options: {
      cwd: '/work/app',
      pathToClaudeCodeExecutable: join(homedir(), '.local', 'bin', 'claude'),
      additionalDirectories: [join(homedir(), '.hangar18', 'attachments')],
      allowedTools: [],
      sessionId: 'chat-1',
    },
  });
  expect(isRunning('chat-1')).toBe(true);
  expect(onChange).toHaveBeenCalledTimes(1);
  goOn();
  await ended();
  expect(isRunning('chat-1')).toBe(false);
  expect(onChange).toHaveBeenCalledTimes(2);
});

it('continues a chat and keeps why its run failed until the next one', async () => {
  fakeRun(failed('Not logged in')).goOn();
  await sendPrompt('/work/app', 'chat-2', false, 'And export', () => {});
  expect(vi.mocked(query).mock.lastCall?.[0].options).toMatchObject({ resume: 'chat-2' });
  await ended();
  expect(await errorOf('chat-2')).toBe('Not logged in');
  fakeRun([]).goOn();
  await sendPrompt('/work/app', 'chat-2', false, 'Try again', () => {});
  expect(await errorOf('chat-2')).toBe('');
});

it('rejects a run that fails as it starts', async () => {
  vi.mocked(query).mockReturnValueOnce(
    Object.assign(
      (async function* () {
        yield failed('No such folder')[0];
      })(),
      { interrupt: vi.fn() },
    ) as never,
  );
  await expect(sendPrompt('/work/app', 'chat-3', true, 'Hi', () => {})).rejects.toThrow('No such folder');
  expect(isRunning('chat-3')).toBe(false);
});

it('stops a run without calling it failed', async () => {
  const { run } = fakeRun(failed('Interrupted'));
  await sendPrompt('/work/app', 'chat-4', false, 'Long job', () => {});
  await stopChat('chat-4');
  await ended();
  expect(run.interrupt).toHaveBeenCalled();
  expect(isRunning('chat-4')).toBe(false);
  expect(await errorOf('chat-4')).toBe('');
});

it('waits on a permission prompt until it is allowed for the chat, and allows it again in the next run', async () => {
  fakeRun([]);
  const onChange = vi.fn();
  await sendPrompt('/work/app', 'chat-5', false, 'Run the tests', onChange);
  const answer = askToTest();
  expect((await chatOf('chat-5'))?.approvals).toEqual([
    {
      id: 'tool-1',
      title: 'Claude wants to run npm test',
      target: 'npm test',
      details: '$ npm test\n\n',
      diff: false,
      forChat: true,
    },
  ]);
  answerApproval('chat-5', 'tool-1', 'chat');
  const sessionRule = {
    type: 'addRules',
    rules: [{ toolName: 'Bash', ruleContent: 'npm test:*' }],
    behavior: 'allow',
    destination: 'session',
  };
  expect(await answer).toEqual({ behavior: 'allow', updatedPermissions: [sessionRule] });
  expect((await chatOf('chat-5'))?.approvals).toEqual([]);
  expect(onChange).toHaveBeenCalledTimes(3);
  fakeRun([]);
  await sendPrompt('/work/app', 'chat-5', false, 'Again', () => {});
  expect(vi.mocked(query).mock.lastCall?.[0].options?.allowedTools).toEqual(['Bash(npm test:*)']);
});

it('stops the turn when a permission prompt is denied, without calling it failed', async () => {
  const { goOn } = fakeRun(failed('Interrupted'));
  await sendPrompt('/work/app', 'chat-6', false, 'Run the tests', () => {});
  const answer = askToTest();
  answerApproval('chat-6', 'tool-1', 'deny');
  expect(await answer).toEqual({ behavior: 'deny', message: 'Denied in hangar18', interrupt: true });
  goOn();
  await ended();
  expect(await errorOf('chat-6')).toBe('');
});
