import MarkdownIt from 'markdown-it';

/** Only the allowed markdown: headings, bold, italic, links, lists, code blocks and tables. No HTML. */
const md = new MarkdownIt('zero').enable(['heading', 'emphasis', 'link', 'list', 'fence', 'table']);

/** Checkboxes are list items starting with `[ ]` or `[x]`. */
const CHECKBOX = /<li>(\s*<p>)?\[([ x])\] /g;

const renderMarkdown = (source: string) =>
  md
    .render(source)
    .replace(
      CHECKBOX,
      (_match, p = '', mark) => `<li>${p}<input type="checkbox" disabled${mark === 'x' ? ' checked' : ''}> `,
    );

export { renderMarkdown };
