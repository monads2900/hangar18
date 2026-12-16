import { randomBytes } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import type { Item, ProjectSummary } from '../shared/api.js';
import { fileTitle, joinItems, splitItems } from './markdown.js';
import { readRegistry } from './registry.js';

/** `<project>/.hangar18/project.json` */
type ProjectSettings = { repo?: string; stagingPort?: number };

/**
 * The files the API serves, by name, with their path in the project; nothing else can be read through it.
 * README.md, CLAUDE.md and the changelog live in the repo; the rest is Hangar 18 data in .hangar18/.
 */
const SERVED_FILES: Record<string, string> = {
  'README.md': 'README.md',
  'CLAUDE.md': 'CLAUDE.md',
  'CHANGELOG.md': 'CHANGELOG.md',
  'FEATURES.md': '.hangar18/FEATURES.md',
  'BUGS.md': '.hangar18/BUGS.md',
  'SCRATCHPAD.md': '.hangar18/SCRATCHPAD.md',
};

/** The files whose changes count as editing the project. */
const EDITED_FILES = ['CHANGELOG.md', '.hangar18/FEATURES.md', '.hangar18/BUGS.md', '.hangar18/SCRATCHPAD.md'];

/** Pasted images, next to the md files that show them: `.hangar18/media/<file>`. */
const MEDIA_DIR = join('.hangar18', 'media');

/** Image types that can be pasted, with their extension. No SVG: it can carry scripts. */
const MEDIA_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

/** The files the API writes: README.md and CLAUDE.md are read only, and only Claude writes the changelog. */
const WRITABLE_FILES = ['FEATURES.md', 'BUGS.md', 'SCRATCHPAD.md'];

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
    EDITED_FILES.map((file) =>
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

const projectPath = async (name: string) => (await readRegistry()).find((p) => p.name === name)?.path;

/** A served file of a registered project, or undefined when it is missing or not served. */
const readServedFile = async (name: string, file: string) => {
  const path = await projectPath(name);
  const relative = SERVED_FILES[file];
  return path && relative ? readProjectFile(path, relative) : undefined;
};

/** Replaces a writable file of a registered project. */
const writeServedFile = async (name: string, file: string, content: string) => {
  const path = await projectPath(name);
  if (!path || !WRITABLE_FILES.includes(file)) throw new Error(`${file} of ${name} can't be written`);
  await writeFile(join(path, SERVED_FILES[file] as string), content);
};

/** Reads the file's items, changes them and writes them back, so changes Claude made meanwhile are kept. */
const changeItems = async (name: string, file: string, change: (items: Item[]) => Item[]) => {
  const content = (await readServedFile(name, file)) as string;
  await writeServedFile(name, file, joinItems(fileTitle(content), change(splitItems(content))));
};

/** Saves a pasted image under a new name, `2026-12-16-14-35-02-a1b2.png`, and returns that name. */
const saveMedia = async (name: string, type: string, data: Uint8Array) => {
  const dir = join((await projectPath(name)) as string, MEDIA_DIR);
  const extension = MEDIA_TYPES[type];
  if (!extension) throw new Error(`${type} can't be pasted`);
  const file = `${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}-${randomBytes(2).toString('hex')}.${extension}`;
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, file), data);
  return file;
};

/** An image from the media folder with its type, or undefined when it is missing or not an image. */
const readMedia = async (name: string, file: string) => {
  const path = await projectPath(name);
  const type = Object.keys(MEDIA_TYPES).find((t) => MEDIA_TYPES[t] === extname(file).slice(1));
  if (!path || !type) return undefined;
  // basename keeps the read inside the media folder.
  const data = await readFile(join(path, MEDIA_DIR, basename(file))).catch(() => undefined);
  return data && { data, type };
};

export { changeItems, listProjects, readMedia, readServedFile, SERVED_FILES, saveMedia, writeServedFile };
