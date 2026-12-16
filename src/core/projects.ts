import { randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { type Item, MEDIA_TYPES, type MediaFile, type ProjectSummary } from '../shared/api.js';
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

/** Pasted and dropped images, next to the md files that show them: `.hangar18/media/<file>`. */
const MEDIA_DIR = join('.hangar18', 'media');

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

const mediaDir = async (name: string) => join((await projectPath(name)) as string, MEDIA_DIR);

const typeOf = (file: string) => Object.keys(MEDIA_TYPES).find((t) => MEDIA_TYPES[t] === extname(file).slice(1));

/** `Login page, step 2!` becomes `login-page-step-2`: safe in a file name and in a markdown link. */
const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const randomPart = () => randomBytes(2).toString('hex');

/**
 * Saves an image and returns its file name: the title as a slug, or the time for a pasted image or an empty slug
 * (`2026-12-16-14-35-02-a1b2.png`). A title that is taken gets a random part, so no image is overwritten.
 */
const saveMedia = async (name: string, title: string | undefined, type: string, data: Uint8Array) => {
  const dir = await mediaDir(name);
  const extension = MEDIA_TYPES[type];
  if (!extension) throw new Error(`${type} can't be saved`);
  await mkdir(dir, { recursive: true });
  const base =
    (title && slug(title)) || `${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}-${randomPart()}`;
  for (const file of [`${base}.${extension}`, `${base}-${randomPart()}.${extension}`]) {
    try {
      await writeFile(join(dir, file), data, { flag: 'wx' });
      return file;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    }
  }
  throw new Error(`${base} is taken`);
};

/** The images in the media folder, newest first; none when the folder doesn't exist yet. */
const listMedia = async (name: string): Promise<MediaFile[]> => {
  const dir = await mediaDir(name);
  const files = (await readdir(dir).catch(() => [])).filter(typeOf);
  const media = await Promise.all(
    files.map(async (file) => ({ file, addedAt: (await stat(join(dir, file))).mtimeMs })),
  );
  return media.sort((a, b) => b.addedAt - a.addedAt);
};

/** Deletes images from the media folder; basename keeps it inside that folder. */
const deleteMedia = async (name: string, files: string[]) => {
  const dir = await mediaDir(name);
  await Promise.all(files.map((file) => rm(join(dir, basename(file)), { force: true })));
};

/** The media files an md file shows: `![...](media/<file>)`. */
const mediaIn = (md: string) => [...md.matchAll(/\]\(media\/([^)\s]+)\)/g)].map((match) => match[1] as string);

/** Removes an item, and deletes the images it showed that no feature, bug or note still shows. */
const removeItem = async (name: string, file: string, title: string) => {
  const item = splitItems((await readServedFile(name, file)) as string).find((i) => i.title === title) as Item;
  await changeItems(name, file, (items) => items.filter((i) => i.title !== title));
  const files = await Promise.all(WRITABLE_FILES.map((f) => readServedFile(name, f)));
  const shown = files.flatMap((md) => mediaIn(md ?? ''));
  await deleteMedia(
    name,
    mediaIn(item.body).filter((media) => !shown.includes(media)),
  );
};

/** An image from the media folder with its type, or undefined when it is missing or not an image. */
const readMedia = async (name: string, file: string) => {
  const path = await projectPath(name);
  const type = typeOf(file);
  if (!path || !type) return undefined;
  // basename keeps the read inside the media folder.
  const data = await readFile(join(path, MEDIA_DIR, basename(file))).catch(() => undefined);
  return data && { data, type };
};

export {
  changeItems,
  deleteMedia,
  listMedia,
  listProjects,
  projectPath,
  readMedia,
  readServedFile,
  removeItem,
  SERVED_FILES,
  saveMedia,
  writeServedFile,
};
