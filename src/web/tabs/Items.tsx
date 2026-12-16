import { useState } from 'react';
import type { Item, Missing } from '../../shared/api.js';
import { send, useLive } from '../live.js';
import { Markdown } from '../Markdown.js';
import { ItemDialog } from './ItemDialog.js';
import { TabHead } from './TabHead.js';

type Props = { project: string; file: string; label: string; intro: string };

/** FEATURES.md or BUGS.md: one card per item, edited in a popup. */
const Items = ({ project, file, label, intro }: Props) => {
  const url = `/api/projects/${encodeURIComponent(project)}/items/${file}`;
  const items = useLive<Item[] | Missing>(url);
  // The item in the popup: undefined when closed, an empty title when adding.
  const [editing, setEditing] = useState<Item>();
  if (!items) return null;
  if ('error' in items) return <p className="muted">{items.error}</p>;

  const save = (item: Item) => {
    if (editing?.title) send('PUT', url, { title: editing.title, item });
    else send('POST', url, item);
  };

  const remove = (title: string) => {
    if (confirm(`Remove "${title}" from ${file}?`)) send('DELETE', url, { title });
  };

  return (
    <>
      <TabHead label={`${label} · ${items.length}`} file={file} intro={intro} />
      <div className="actions">
        <button type="button" className="button accent" onClick={() => setEditing({ title: '', body: '' })}>
          + Add {label.toLowerCase().replace(/s$/, '')}
        </button>
      </div>
      <div className="items">
        {items.map((item) => (
          <article key={item.title} className="card entry">
            <div className="entry-head">
              <h2>{item.title}</h2>
              <button type="button" className="icon-button" onClick={() => setEditing(item)}>
                Edit
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove ${item.title}`}
                onClick={() => remove(item.title)}
              >
                ✕
              </button>
            </div>
            <Markdown source={item.body} project={project} />
          </article>
        ))}
      </div>
      {editing && (
        <ItemDialog project={project} item={editing} file={file} onSave={save} onClose={() => setEditing(undefined)} />
      )}
    </>
  );
};

export { Items };
