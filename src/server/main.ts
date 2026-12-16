import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { createApp, webRootFor } from './app.js';
import { watchProjects } from './watcher.js';

const port = Number(process.env.HANGAR18_PORT ?? 4180);
const hostname = process.env.HANGAR18_HOST ?? '127.0.0.1';

const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'package.json'), 'utf8')) as {
  version: string;
};

const app = createApp(pkg.version, webRootFor(import.meta.dirname), await watchProjects());

serve({ fetch: app.fetch, port, hostname }, (info) => {
  console.log(`Hangar 18 listening on http://${info.address}:${info.port}`);
});
