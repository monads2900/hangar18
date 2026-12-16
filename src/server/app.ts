import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import type { HealthResponse } from '../shared/api.js';

type AppOptions = {
  version: string;
  /** Folder with the built web app. Omit in development, where Vite serves it. */
  webRoot?: string;
};

const createApp = ({ version, webRoot }: AppOptions): Hono => {
  const app = new Hono();

  app.get('/api/health', (c) => c.json<HealthResponse>({ status: 'ok', name: 'hangar18', version }));
  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

  if (webRoot && existsSync(webRoot)) {
    app.use('/*', serveStatic({ root: webRoot }));
    // Single-page app: every other path gets index.html.
    app.get('/*', serveStatic({ root: webRoot, path: 'index.html' }));
    app.get('/*', (c) => c.text('Not found', 404));
  }

  return app;
};

const defaultWebRoot = (serverDir: string): string => join(serverDir, '..', 'web');

export { createApp, defaultWebRoot };
