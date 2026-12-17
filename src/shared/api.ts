/** Types and constants shared by the server and the web app. */

type HealthResponse = {
  status: 'ok';
  name: 'hangar18';
  version: string;
};

/** A registered project with its settings and when its md files last changed. */
type ProjectSummary = { name: string; path: string; repo?: string; stagingPort?: number; editedAt: number };

/** One H2 section of FEATURES.md, BUGS.md or CHANGELOG.md. */
type Item = { title: string; body: string };

/** What the API answers for a missing file. */
type Missing = { error: string };

/** An image in `.hangar18/media/`, with when it was added (its modified time). */
type MediaFile = { file: string; addedAt: number };

/** Image types that can be pasted or dropped, with their extension. No SVG: it can carry scripts. */
const MEDIA_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

/**
 * A permission prompt a running chat waits on: Claude's sentence ("Claude wants to run a command"), the tool call as
 * a chat shows it (`target`, `details`, `diff`), and whether it can be allowed for the rest of the chat.
 */
type Approval = { id: string; title: string; target: string; details: string; diff: boolean; forChat: boolean };

/** The answers to a permission prompt: allow once, allow for the rest of the chat, or deny. */
type Choice = 'once' | 'chat' | 'deny';

/**
 * A Claude Code session in a project's folder; `running` while hangar18 runs it, `error` why its last run there
 * failed (empty if it didn't), and the permission prompts it waits on.
 */
type ChatSummary = {
  id: string;
  title: string;
  lastModified: number;
  running: boolean;
  error: string;
  approvals: Approval[];
};

/**
 * One row of a chat: what the user wrote, Claude's text, or a tool call as one line (`verb`, `target`, `note`:
 * "Edit app/models/invoice.py +42 −3") with `details` to show when opened; `diff` details start lines with + or −.
 */
type ChatRow =
  | { type: 'user' | 'assistant'; text: string }
  | { type: 'tool'; verb: string; target: string; note: string; details: string; diff: boolean; error: boolean };

export type { Approval, ChatRow, ChatSummary, Choice, HealthResponse, Item, MediaFile, Missing, ProjectSummary };
export { MEDIA_TYPES };
