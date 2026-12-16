import { expect, it } from 'vitest';
import { fileTitle, joinItems, splitItems } from '../markdown.js';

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

it('joins items with three blank lines between them', () => {
  const md =
    '# Features\n\n## Recurring invoices\nEvery month.\n\n### Rules\n- On the 1st\n\n\n\n## Cache fonts\nOnce.\n';
  expect(joinItems('Features', splitItems(md))).toBe(md);
});

it('joins no items into only the title', () => {
  expect(joinItems('Features', [])).toBe('# Features\n');
});

it('reads the file title', () => {
  expect(fileTitle('# Features\n\n## Search\n')).toBe('Features');
});
