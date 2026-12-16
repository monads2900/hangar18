/** One H2 section of FEATURES.md, BUGS.md or CHANGELOG.md. */
type Item = { title: string; body: string };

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

export { type Item, splitItems };
