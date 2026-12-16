import type { Item, Missing } from '../../shared/api.js';
import { useLive } from '../live.js';
import { Markdown, splitDate } from '../Markdown.js';
import { TabHead } from './TabHead.js';

/** CHANGELOG.md as a timeline, newest first (the file's order). */
const Changelog = ({ project }: { project: string }) => {
  const items = useLive<Item[] | Missing>(`/api/projects/${encodeURIComponent(project)}/items/CHANGELOG.md`);
  if (!items) return null;
  if ('error' in items) return <p className="muted">{items.error}</p>;

  return (
    <>
      <TabHead
        label="Changelog"
        file="CHANGELOG.md · read only"
        intro="Claude adds an entry when it finishes a feature or fix. Newest first."
      />
      <ol className="timeline">
        {items.map((item) => {
          const { date, title } = splitDate(item.title);
          return (
            <li key={item.title}>
              <div className="date mono">{date}</div>
              <h2>{title}</h2>
              <Markdown source={item.body} project={project} />
            </li>
          );
        })}
      </ol>
    </>
  );
};

export { Changelog };
