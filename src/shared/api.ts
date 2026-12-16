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

export type { HealthResponse, Item, MediaFile, Missing, ProjectSummary };
export { MEDIA_TYPES };
