import type { Item } from '../shared/api.js';

const FENCE = /^\s*(```|~~~)/;

/** Splits a file into its H2 items. Text before the first H2 (the H1 title) is dropped; `## ` inside code blocks is body. */
const splitItems = (md: string): Item[] => {
  const items: Item[] = [];
  let inFence = false;
  for (const line of md.split('\n')) {
    if (FENCE.test(line)) inFence = !inFence;
    const current = items.at(-1);
    if (!inFence && line.startsWith('## ')) items.push({ title: line.slice(3).trim(), body: '' });
    else if (current) current.body += `${line}\n`;
  }
  return items.map((item) => ({ ...item, body: item.body.trim() }));
};

/** The reverse of splitItems: the H1 title, then the items, three blank lines apart. */
const joinItems = (title: string, items: Item[]) => {
  const body = items.map((item) => `## ${item.title}\n${item.body}`.trim()).join('\n\n\n\n');
  return `${`# ${title}\n\n${body}`.trim()}\n`;
};

/** The text of the H1, which every project file starts with. */
const fileTitle = (md: string) => (/^# (.+)$/m.exec(md) as RegExpExecArray)[1] as string;

export { fileTitle, joinItems, splitItems };
