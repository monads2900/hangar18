import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';

describe('api', () => {
  const app = createApp({ version: '1.2.3' });

  it('reports health', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', name: 'hangar18', version: '1.2.3' });
  });

  it('returns JSON 404 for unknown API paths', async () => {
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });
});

describe('web app', () => {
  const webRoot = mkdtempSync(join(tmpdir(), 'hangar18-web-'));
  mkdirSync(join(webRoot, 'assets'));
  writeFileSync(join(webRoot, 'index.html'), '<!doctype html><title>Hangar 18</title>');
  writeFileSync(join(webRoot, 'assets', 'app.js'), 'console.log(1)');
  const app = createApp({ version: '0.0.0', webRoot });

  it('serves static files', async () => {
    const res = await app.request('/assets/app.js');
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('console.log(1)');
  });

  it('serves index.html for client-side routes', async () => {
    const res = await app.request('/projects/invoicer/features');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<title>Hangar 18</title>');
  });

  it('keeps API 404s as JSON', async () => {
    const res = await app.request('/api/nope');
    expect(res.headers.get('content-type')).toContain('application/json');
  });
});
