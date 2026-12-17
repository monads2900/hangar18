import { homedir } from 'node:os';
import { join } from 'node:path';
import { listSessions, query } from '@anthropic-ai/claude-agent-sdk';
import { expect, it, vi } from 'vitest';
import { isRunning, listChats, sendPrompt, stopChat } from '../chats.js';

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

const errorOf = async (id: string) => {
  vi.mocked(listSessions).mockResolvedValueOnce([{ sessionId: id, summary: 'A chat', lastModified: 1 }] as never);
  return (await listChats('/work/app'))[0]?.error;
};

it('runs a new chat in the project folder with the installed Claude Code until it ends', async () => {
  const { goOn } = fakeRun([{ type: 'result', subtype: 'success', is_error: false, result: 'Done' }]);
  const onChange = vi.fn();
  await sendPrompt('/work/app', 'chat-1', true, 'Add search', onChange);
  expect(query).toHaveBeenLastCalledWith({
    prompt: 'Add search',
    options: {
      cwd: '/work/app',
      pathToClaudeCodeExecutable: join(homedir(), '.local', 'bin', 'claude'),
      additionalDirectories: [join(homedir(), '.hangar18', 'attachments')],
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
