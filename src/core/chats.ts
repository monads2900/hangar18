import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, relative } from 'node:path';
import {
  type CanUseTool,
  getSessionMessages,
  listSessions,
  type PermissionUpdate,
  type Query,
  query,
  type SDKMessage,
  type SessionMessage,
} from '@anthropic-ai/claude-agent-sdk';
import type { Approval, ChatRow, ChatSummary, Choice } from '../shared/api.js';
import { hangarHome } from './registry.js';

/** The parts of a message's content that a chat shows; the rest (thinking, images) is skipped. */
type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, string> }
  | { type: 'tool_result'; tool_use_id: string; content: string | Block[]; is_error?: boolean }
  | { type: 'thinking' | 'image' };

/** What the session files keep per message, beyond the SDK's type. */
type Message = SessionMessage & { is_meta?: boolean; isCompactSummary?: boolean };

/** Tool details longer than this are cut, so one big file read doesn't make the chat slow. */
const MAX_LINES = 200;

/**
 * Claude Code keeps a project's sessions in `~/.claude/projects/<its path, with every other character a dash>/`.
 * The SDK resolves symlinks first; registered paths are real paths, so this doesn't.
 */
const sessionsDir = (projectPath: string) =>
  join(homedir(), '.claude', 'projects', projectPath.replace(/[^a-zA-Z0-9]/g, '-'));

const contentOf = (message: SessionMessage) => (message.message as { content: string | Block[] }).content;

const blocksOf = (message: SessionMessage) => {
  const content = contentOf(message);
  return typeof content === 'string' ? [{ type: 'text', text: content } as Block] : content;
};

const textOf = (content: string | Block[]) =>
  typeof content === 'string' ? content : content.map((block) => (block.type === 'text' ? block.text : '')).join('\n');

const lineCount = (text = '') => (text ? text.split('\n').length : 0);

const cut = (text: string) => {
  const lines = text.split('\n');
  if (lines.length <= MAX_LINES) return text;
  return `${lines.slice(0, MAX_LINES).join('\n')}\n… ${lines.length - MAX_LINES} more lines`;
};

const prefixed = (prefix: string, text = '') => (text ? text.split('\n').map((line) => prefix + line) : []);

/** The one-line summary of a tool call, as "Edit app/models/invoice.py +42 −3", and what it shows when opened. */
const describeTool = (name: string, input: Record<string, string>, result: string, projectPath: string) => {
  const path = input.file_path ? relative(projectPath, input.file_path) : '';
  switch (name) {
    case 'Read':
      return { verb: 'Read', target: path, note: '', details: '', diff: false };
    case 'Edit':
      return {
        verb: 'Edit',
        target: path,
        note: `+${lineCount(input.new_string)} −${lineCount(input.old_string)}`,
        details: cut([...prefixed('- ', input.old_string), ...prefixed('+ ', input.new_string)].join('\n')),
        diff: true,
      };
    case 'Write':
      return {
        verb: 'Write',
        target: path,
        note: `+${lineCount(input.content)}`,
        details: cut(prefixed('+ ', input.content).join('\n')),
        diff: true,
      };
    case 'Bash':
      return {
        verb: 'Ran',
        target: input.command ?? '',
        note: '',
        details: cut(`$ ${input.command}\n\n${result}`),
        diff: false,
      };
    case 'Grep':
      return { verb: 'Searched', target: input.pattern ?? '', note: '', details: cut(result), diff: false };
    case 'Glob':
      return { verb: 'Listed', target: input.pattern ?? '', note: '', details: cut(result), diff: false };
    case 'WebFetch':
      return { verb: 'Fetched', target: input.url ?? '', note: '', details: cut(result), diff: false };
    case 'WebSearch':
      return { verb: 'Searched the web', target: input.query ?? '', note: '', details: cut(result), diff: false };
    case 'Skill':
      return { verb: 'Skill', target: input.skill ?? '', note: '', details: cut(result), diff: false };
    case 'Agent':
    case 'Task':
      return { verb: 'Agent', target: input.description ?? '', note: '', details: cut(result), diff: false };
    default:
      return { verb: name, target: '', note: '', details: cut(result), diff: false };
  }
};

/**
 * A session's messages as chat rows: what the user wrote, Claude's text, and one row per tool call with its result.
 * Thinking, meta messages and tool results on their own are left out.
 */
const toRows = (messages: Message[], projectPath: string): ChatRow[] => {
  const results = new Map<string, { text: string; error: boolean }>();
  for (const message of messages)
    for (const block of blocksOf(message))
      if (block.type === 'tool_result')
        results.set(block.tool_use_id, { text: textOf(block.content), error: block.is_error === true });

  return messages.flatMap((message): ChatRow[] => {
    if (message.isCompactSummary)
      return [
        {
          type: 'tool',
          verb: 'Summary',
          target: 'of the conversation before this point',
          note: '',
          details: textOf(contentOf(message)),
          diff: false,
          error: false,
        },
      ];
    if (message.is_meta) return [];
    return blocksOf(message).flatMap((block): ChatRow[] => {
      if (block.type === 'text' && block.text.trim())
        return [{ type: message.type === 'user' ? 'user' : 'assistant', text: block.text }];
      if (block.type !== 'tool_use') return [];
      const result = results.get(block.id) ?? { text: '', error: false };
      return [
        { type: 'tool', ...describeTool(block.name, block.input, result.text, projectPath), error: result.error },
      ];
    });
  });
};

/** One session as chat rows. */
const readChat = async (projectPath: string, id: string) =>
  toRows(await getSessionMessages(id, { dir: projectPath }), projectPath);

/**
 * The chats hangar18 is running, by session id; why a chat's last run failed; the permission prompts each chat is
 * waiting on; and the permissions given for the rest of a chat. In memory only: no state of its own, so a restart of
 * hangar18 stops its runs and forgets what was allowed.
 */
const runs = new Map<string, Query>();
const failures = new Map<string, string>();
const stopping = new Set<string>();
const asks = new Map<string, Ask[]>();
const allowed = new Map<string, PermissionUpdate[]>();

type Ask = Approval & { answer: (choice: Choice) => void };

/** Files attached to prompts: hangar18's own folder, which every run may read, so nothing lands in the project. */
const attachmentsDir = () => join(hangarHome(), 'attachments');

/** Saves a file attached to a prompt, under its own name in a folder of its own, and gives its path. */
const saveAttachment = async (name: string, data: Uint8Array) => {
  const dir = join(attachmentsDir(), randomUUID());
  await mkdir(dir, { recursive: true });
  const path = join(dir, basename(name));
  await writeFile(path, data);
  return path;
};

/** Runs use the Claude Code installed for the user, the one a terminal runs, with its login and settings. */
const claudeCode = () => join(homedir(), '.local', 'bin', 'claude');

/** The sessions in a project's folder, last active first; whether hangar18 runs them and what they wait on. */
const listChats = async (projectPath: string): Promise<ChatSummary[]> =>
  (await listSessions({ dir: projectPath })).map((session) => ({
    id: session.sessionId,
    title: session.summary,
    lastModified: session.lastModified,
    running: runs.has(session.sessionId),
    error: failures.get(session.sessionId) ?? '',
    approvals: (asks.get(session.sessionId) ?? []).map(({ answer, ...approval }) => approval),
  }));

const isRunning = (id: string) => runs.has(id);

/** Why a run failed, from its result message; empty for any other message. */
const failureIn = (message: SDKMessage) => {
  if (message.type !== 'result' || !message.is_error) return '';
  return message.subtype === 'success' ? message.result : message.errors.join('\n');
};

/** Reads a run to its end in the background, keeping why it failed unless it was stopped or denied. */
const finish = async (id: string, run: Query, onChange: () => void) => {
  try {
    for await (const message of run) {
      const failure = failureIn(message);
      if (failure && !stopping.has(id)) failures.set(id, failure);
    }
  } catch (error) {
    failures.set(id, String(error));
  }
  runs.delete(id);
  stopping.delete(id);
  asks.delete(id);
  onChange();
};

/**
 * What a chat allowed for the rest of the chat, as options for its next run: the rules (`Bash(npm test:*)`) as
 * allowed tools, and a permission mode (`acceptEdits`) when one was given.
 */
const allowedOptions = (id: string) => {
  const updates = allowed.get(id) ?? [];
  const rules = updates.flatMap((update) =>
    update.type === 'addRules' && update.behavior === 'allow'
      ? update.rules.map((rule) => (rule.ruleContent ? `${rule.toolName}(${rule.ruleContent})` : rule.toolName))
      : [],
  );
  const mode = updates.findLast((update) => update.type === 'setMode');
  return { allowedTools: rules, ...(mode && { permissionMode: mode.mode }) };
};

/**
 * The permission prompt of a chat's run: it waits until it's answered in the browser. Allow for this chat takes the
 * rules Claude Code suggests for "don't ask again", for this run and the chat's next ones. Deny stops the turn, as in
 * a terminal, and isn't a failure.
 */
const askInBrowser =
  (projectPath: string, id: string, onChange: () => void): CanUseTool =>
  (tool, input, { signal, suggestions = [], title, toolUseID }) =>
    new Promise((resolve) => {
      // Never written to a settings file: they last as long as the chat, in memory.
      const forChat = suggestions.map((update) => ({ ...update, destination: 'session' as const }));
      const { target, details, diff } = describeTool(tool, input as Record<string, string>, '', projectPath);
      const done = () => {
        asks.set(
          id,
          (asks.get(id) ?? []).filter((ask) => ask.id !== toolUseID),
        );
        onChange();
      };
      const answer = (choice: Choice) => {
        done();
        if (choice === 'deny') {
          stopping.add(id);
          resolve({ behavior: 'deny', message: 'Denied in hangar18', interrupt: true });
          return;
        }
        if (choice === 'chat') allowed.set(id, [...(allowed.get(id) ?? []), ...forChat]);
        resolve({ behavior: 'allow', updatedPermissions: choice === 'chat' ? forChat : [] });
      };
      const ask = { id: toolUseID, title: title ?? `Claude wants to use ${tool}`, target, details, diff };
      asks.set(id, [...(asks.get(id) ?? []), { ...ask, forChat: forChat.length > 0, answer }]);
      signal.addEventListener('abort', done);
      onChange();
    });

/**
 * Sends a prompt to a chat, as one run of Claude Code in the project's folder: a new chat with this id, or the next
 * turn of an existing one. Resolves once Claude Code has started, and rejects when it can't (no login, say); the run
 * then goes on in the background, also when the browser closes. `onChange` is called when it starts and ends, and
 * when a permission prompt waits or is answered. Attached files are always readable.
 */
const sendPrompt = async (projectPath: string, id: string, isNew: boolean, prompt: string, onChange: () => void) => {
  const session = isNew ? { sessionId: id } : { resume: id };
  const run = query({
    prompt,
    options: {
      cwd: projectPath,
      pathToClaudeCodeExecutable: claudeCode(),
      additionalDirectories: [attachmentsDir()],
      canUseTool: askInBrowser(projectPath, id, onChange),
      ...allowedOptions(id),
      ...session,
    },
  });
  failures.delete(id);
  const first = await run.next();
  if (first.value && failureIn(first.value)) throw new Error(failureIn(first.value));
  runs.set(id, run);
  onChange();
  finish(id, run, onChange);
};

/** Answers a chat's permission prompt: allow once, allow for the rest of the chat, or deny. */
const answerApproval = (id: string, approval: string, choice: Choice) =>
  asks
    .get(id)
    ?.find((ask) => ask.id === approval)
    ?.answer(choice);

/** Stops a running chat at once, like Esc in a terminal. */
const stopChat = async (id: string) => {
  stopping.add(id);
  await runs.get(id)?.interrupt();
};

export { answerApproval, isRunning, listChats, readChat, saveAttachment, sendPrompt, sessionsDir, stopChat, toRows };
