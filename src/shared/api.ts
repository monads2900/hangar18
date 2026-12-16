/** Types shared by the server and the web app. */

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

export type { HealthResponse, Item, Missing, ProjectSummary };
