import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** One registered project: its title in the list and where it lives on disk. */
type Project = { name: string; path: string };

const hangarHome = () => join(homedir(), '.hangar18');

const registryFile = () => join(hangarHome(), 'registry.json');

const readRegistry = async (): Promise<Project[]> => {
  try {
    return JSON.parse(await readFile(registryFile(), 'utf8')) as Project[];
  } catch (err) {
    // Nothing registered yet.
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
};

const saveRegistry = async (projects: Project[]) => {
  await mkdir(hangarHome(), { recursive: true });
  await writeFile(registryFile(), `${JSON.stringify(projects, null, 2)}\n`);
};

/** Adds the project, replacing an entry with the same path. */
const register = async (project: Project) => {
  const others = (await readRegistry()).filter((p) => p.path !== project.path);
  await saveRegistry([...others, project]);
};

const unregister = async (project: Project) => {
  await saveRegistry((await readRegistry()).filter((p) => p.path !== project.path));
};

export { hangarHome, type Project, readRegistry, register, unregister };
