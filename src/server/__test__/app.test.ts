import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createApp } from '../app.js';

const webRoot = mkdtempSync(join(tmpdir(), 'hangar18-web-'));
writeFileSync(join(webRoot, 'index.html'), '<!doctype html><title>Hangar 18</title>');
const app = createApp('1.2.3', webRoot);

it('reports health', async () => {
  const res = await app.request('/api/health');
  expect(await res.json()).toEqual({ status: 'ok', name: 'hangar18', version: '1.2.3' });
});

it('returns a JSON 404 for unknown API paths', async () => {
  const res = await app.request('/api/nope');
  expect(res.status).toBe(404);
});

it('serves index.html for client-side routes', async () => {
  const res = await app.request('/projects/invoicer');
  expect(await res.text()).toContain('<title>Hangar 18</title>');
});
