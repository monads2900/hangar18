import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { readRegistry, register, unregister } from '../registry.js';

// The registry lives in ~/.hangar18: point HOME at a temp folder so tests never touch the real one.
const realHome = process.env.HOME;
beforeEach(() => {
  process.env.HOME = mkdtempSync(join(tmpdir(), 'hangar18-'));
});
afterEach(() => {
  rmSync(process.env.HOME as string, { recursive: true, force: true });
  process.env.HOME = realHome;
});

const invoicer = { name: 'invoicer', path: '/srv/projects/invoicer' };
const shop = { name: 'shop', path: '/home/me/shop' };

it('registers projects', async () => {
  expect(await readRegistry()).toEqual([]);
  await register(invoicer);
  await register(shop);
  expect(await readRegistry()).toEqual([invoicer, shop]);
});

it('replaces the entry when the same path is registered again', async () => {
  await register(invoicer);
  await register({ ...invoicer, name: 'billing' });
  expect(await readRegistry()).toEqual([{ ...invoicer, name: 'billing' }]);
});

it('unregisters by path', async () => {
  await register(invoicer);
  await register(shop);
  await unregister(invoicer);
  expect(await readRegistry()).toEqual([shop]);
});
