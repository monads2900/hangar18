import MarkdownIt from 'markdown-it';

/** Only the allowed markdown: headings, bold, italic, links, images, lists, code blocks and tables. No HTML. */
const md = new MarkdownIt('zero').enable(['heading', 'emphasis', 'link', 'image', 'list', 'fence', 'table']);

/**
 * Claude's chat text is not a project file, so it gets all of markdown (inline code, quotes, rules) except images.
 * HTML stays escaped.
 */
const chatMd = new MarkdownIt().disable(['image']);

/** Checkboxes are list items starting with `[ ]` or `[x]`. */
const CHECKBOX = /<li>(\s*<p>)?\[([ x])\] /g;

const checkboxes = (html: string) =>
  html.replace(
    CHECKBOX,
    (_match, p = '', mark) => `<li>${p}<input type="checkbox" disabled${mark === 'x' ? ' checked' : ''}> `,
  );

const renderMarkdown = (source: string) => checkboxes(md.render(source));

const renderChat = (source: string) => checkboxes(chatMd.render(source));

const mediaUrl = (project: string) => `/api/projects/${encodeURIComponent(project)}/media`;

/** Images in the files point to `media/<file>`, next to the md files in .hangar18; the browser loads them from the API. */
const toUrls = (markdown: string, project: string) => markdown.replaceAll('](media/', `](${mediaUrl(project)}/`);

/** The reverse of toUrls, for saving. */
const toPaths = (markdown: string, project: string) => markdown.replaceAll(`](${mediaUrl(project)}/`, '](media/');

const DATED = /^(\d{4}-\d{2}-\d{2}): (.+)$/;

/** Changelog titles: `2026-12-03: Added CSV export` → date and title; a title without a date stays whole. */
const splitDate = (title: string) => {
  const [, date = '', rest = title] = DATED.exec(title) ?? [];
  return { date, title: rest };
};

const Markdown = ({ source, project }: { source: string; project: string }) => (
  // biome-ignore lint/security/noDangerouslySetInnerHtml: markdown-it escapes HTML in the source and drops unsafe links.
  <div className="md" dangerouslySetInnerHTML={{ __html: renderMarkdown(toUrls(source, project)) }} />
);

const ChatText = ({ source }: { source: string }) => (
  // biome-ignore lint/security/noDangerouslySetInnerHtml: markdown-it escapes HTML in the source and drops unsafe links.
  <div className="md" dangerouslySetInnerHTML={{ __html: renderChat(source) }} />
);

export { ChatText, Markdown, mediaUrl, renderChat, renderMarkdown, splitDate, toPaths, toUrls };
