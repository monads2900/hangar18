import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { createApp, defaultWebRoot } from './app.js';

// Phase 1 moves these into ~/.hangar18/config.json.
const port = Number(process.env.HANGAR18_PORT ?? 4180);
const hostname = process.env.HANGAR18_HOST ?? '127.0.0.1';

const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'package.json'), 'utf8')) as {
  version: string;
};

const app = createApp({ version: pkg.version, webRoot: defaultWebRoot(import.meta.dirname) });

serve({ fetch: app.fetch, port, hostname }, (info) => {
  console.log(`Hangar 18 listening on http://${info.address}:${info.port}`);
});
