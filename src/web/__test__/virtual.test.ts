import { expect, it } from 'vitest';
import { visibleRows } from '../virtual.js';

it('draws the rows on screen plus two on either side', () => {
  // A list of 100 rows of 100px, starting 200px down a 600px screen: rows 0-3 are on screen.
  expect(visibleRows(200, 600, 100, 100)).toEqual({ first: 0, last: 6 });
  // Scrolled 1000px past its top: rows 10-15 are on screen.
  expect(visibleRows(-1000, 600, 100, 100)).toEqual({ first: 8, last: 18 });
  // Never past the end.
  expect(visibleRows(-9800, 600, 100, 100)).toEqual({ first: 96, last: 100 });
});
