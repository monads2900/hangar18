import { homedir } from 'node:os';
import { join, relative } from 'node:path';
import { getSessionMessages, listSessions, type SessionMessage } from '@anthropic-ai/claude-agent-sdk';
import type { ChatRow, ChatSummary } from '../shared/api.js';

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

/** The sessions in a project's folder, last active first. */
const listChats = async (projectPath: string): Promise<ChatSummary[]> =>
  (await listSessions({ dir: projectPath })).map((session) => ({
    id: session.sessionId,
    title: session.summary,
    lastModified: session.lastModified,
  }));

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

export { listChats, readChat, sessionsDir, toRows };
