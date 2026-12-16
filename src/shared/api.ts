/** Types shared by the server and the web app. */

type HealthResponse = {
  status: 'ok';
  name: 'hangar18';
  version: string;
};

/** A registered project with its settings and when its md files last changed. */
type ProjectSummary = { name: string; path: string; repo?: string; stagingPort?: number; editedAt: number };

export type { HealthResponse, ProjectSummary };
