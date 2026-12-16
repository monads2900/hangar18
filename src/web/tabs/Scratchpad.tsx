import type { Missing } from '../../shared/api.js';
import { useLive } from '../live.js';
import { Markdown } from '../Markdown.js';

/** SCRATCHPAD.md as one document, without its H1 file title. */
const Scratchpad = ({ project }: { project: string }) => {
  const data = useLive<{ content: string } | Missing>(
    `/api/projects/${encodeURIComponent(project)}/files/SCRATCHPAD.md`,
  );
  if (!data) return null;
  if ('error' in data) return <p className="muted">{data.error}</p>;

  return (
    <section className="card">
      <div className="card-bar">
        <span className="chip mono">SCRATCHPAD.md</span>
      </div>
      <div className="card-body">
        <Markdown source={data.content.replace(/^# .*\n/, '')} />
      </div>
    </section>
  );
};

export { Scratchpad };
