import type { Item, Missing } from '../../shared/api.js';
import { useLive } from '../live.js';
import { Markdown } from '../Markdown.js';
import { TabHead } from './TabHead.js';

type Props = { project: string; file: string; label: string; intro: string };

/** FEATURES.md or BUGS.md: one card per item. */
const Items = ({ project, file, label, intro }: Props) => {
  const items = useLive<Item[] | Missing>(`/api/projects/${encodeURIComponent(project)}/items/${file}`);
  if (!items) return null;
  if ('error' in items) return <p className="muted">{items.error}</p>;

  return (
    <>
      <TabHead label={`${label} · ${items.length}`} file={file} intro={intro} />
      <div className="items">
        {items.map((item) => (
          <article key={item.title} className="card entry">
            <h2>{item.title}</h2>
            <Markdown source={item.body} />
          </article>
        ))}
      </div>
    </>
  );
};

export { Items };
