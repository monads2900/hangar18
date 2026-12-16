import { expect, it } from 'vitest';
import { renderMarkdown, splitDate } from '../Markdown.js';

it('renders the allowed markdown', () => {
  expect(renderMarkdown('## Title\n\n**bold** and *italic*, [link](https://example.com)')).toBe(
    '<h2>Title</h2>\n<p><strong>bold</strong> and <em>italic</em>, <a href="https://example.com">link</a></p>\n',
  );
});

it('leaves out inline code, images and HTML', () => {
  // An image is not rendered; its [alt](src) part still reads as a link.
  expect(renderMarkdown('`code` ![alt](x.png) <b>html</b>')).toBe(
    '<p>`code` !<a href="x.png">alt</a> &lt;b&gt;html&lt;/b&gt;</p>\n',
  );
});

it('renders checkboxes', () => {
  expect(renderMarkdown('- [ ] open\n- [x] done')).toBe(
    '<ul>\n<li><input type="checkbox" disabled> open</li>\n<li><input type="checkbox" disabled checked> done</li>\n</ul>\n',
  );
});

it('splits the date from a changelog title', () => {
  expect(splitDate('2026-12-03: Added CSV export')).toEqual({ date: '2026-12-03', title: 'Added CSV export' });
});

it('keeps a changelog title without a date whole', () => {
  expect(splitDate('Added CSV export')).toEqual({ date: '', title: 'Added CSV export' });
});
