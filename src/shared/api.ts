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
 * A Claude Code session in a project's folder; `running` while hangar18 runs it, `error` why its last run there
 * failed (empty if it didn't).
 */
type ChatSummary = { id: string; title: string; lastModified: number; running: boolean; error: string };

/**
 * One row of a chat: what the user wrote, Claude's text, or a tool call as one line (`verb`, `target`, `note`:
 * "Edit app/models/invoice.py +42 −3") with `details` to show when opened; `diff` details start lines with + or −.
 */
type ChatRow =
  | { type: 'user' | 'assistant'; text: string }
  | { type: 'tool'; verb: string; target: string; note: string; details: string; diff: boolean; error: boolean };

export type { ChatRow, ChatSummary, HealthResponse, Item, MediaFile, Missing, ProjectSummary };
export { MEDIA_TYPES };
