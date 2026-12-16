import { expect, it } from 'vitest';
import { splitItems } from '../markdown.js';

it('splits a file into H2 items and drops the H1', () => {
  const md =
    '# Features\n\n## Recurring invoices\nEvery month.\n\n### Rules\n- On the 1st\n\n\n\n## Cache fonts\nOnce.\n';
  expect(splitItems(md)).toEqual([
    { title: 'Recurring invoices', body: 'Every month.\n\n### Rules\n- On the 1st' },
    { title: 'Cache fonts', body: 'Once.' },
  ]);
});

it('keeps ## lines inside code blocks in the body', () => {
  const md = '# Bugs\n\n## Broken header\n```md\n## not a title\n```\nAfter.\n';
  expect(splitItems(md)).toEqual([{ title: 'Broken header', body: '```md\n## not a title\n```\nAfter.' }]);
});

it('returns no items for a file with only its title', () => {
  expect(splitItems('# Features\n')).toEqual([]);
});
