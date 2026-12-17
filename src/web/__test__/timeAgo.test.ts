import { expect, it } from 'vitest';
import { timeAgo, whenGroup } from '../timeAgo.js';

const now = Date.UTC(2026, 11, 16, 12);
const minutes = (n: number) => now - n * 60_000;

it('says how long ago a time was', () => {
  expect(timeAgo(now - 5_000, now)).toBe('just now');
  expect(timeAgo(minutes(12), now)).toBe('12 min ago');
  expect(timeAgo(minutes(60 * 3), now)).toBe('3 h ago');
  expect(timeAgo(minutes(60 * 24), now)).toBe('1 day ago');
  expect(timeAgo(minutes(60 * 24 * 4), now)).toBe('4 days ago');
  expect(timeAgo(minutes(60 * 24 * 7), now)).toBe('1 week ago');
  expect(timeAgo(minutes(60 * 24 * 90), now)).toBe('3 months ago');
});

it('groups times into today, this week and earlier', () => {
  const noon = new Date(2026, 11, 16, 12).getTime();
  expect(whenGroup(new Date(2026, 11, 16, 0, 5).getTime(), noon)).toBe('Today');
  expect(whenGroup(new Date(2026, 11, 15, 23).getTime(), noon)).toBe('This week');
  expect(whenGroup(new Date(2026, 11, 10).getTime(), noon)).toBe('This week');
  expect(whenGroup(new Date(2026, 11, 1).getTime(), noon)).toBe('Earlier');
});
