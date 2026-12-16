import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { type Project, readRegistry } from './registry.js';

/** `<project>/.hangar18/project.json` */
type ProjectSettings = { repo?: string; stagingPort?: number };

/** A registered project with its settings and when its md files last changed. */
type ProjectSummary = Project & ProjectSettings & { editedAt: number };

const PROJECT_FILES = ['FEATURES.md', 'BUGS.md', 'CHANGELOG.md', 'SCRATCHPAD.md'];

/** Contents of a file in the project, or undefined when it is missing (the UI shows a message). */
const readProjectFile = async (projectPath: string, file: string) => {
  try {
    return await readFile(join(projectPath, file), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw err;
  }
};

const readSettings = async (projectPath: string): Promise<ProjectSettings> =>
  JSON.parse((await readProjectFile(projectPath, '.hangar18/project.json')) ?? '{}');

const editedAt = async (projectPath: string) => {
  const times = await Promise.all(
    PROJECT_FILES.map((file) =>
      stat(join(projectPath, file)).then(
        (s) => s.mtimeMs,
        () => 0,
      ),
    ),
  );
  return Math.max(...times);
};

/** All registered projects, last edited first. */
const listProjects = async (): Promise<ProjectSummary[]> => {
  const summaries = await Promise.all(
    (await readRegistry()).map(async (project) => ({
      ...project,
      ...(await readSettings(project.path)),
      editedAt: await editedAt(project.path),
    })),
  );
  return summaries.sort((a, b) => b.editedAt - a.editedAt);
};

export { listProjects, type ProjectSummary, readProjectFile };
