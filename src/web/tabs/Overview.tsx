import { useState } from 'react';
import type { Missing } from '../../shared/api.js';
import { useLive } from '../live.js';
import { Markdown } from '../Markdown.js';

const FILES = ['README.md', 'CLAUDE.md'];

/** README.md or CLAUDE.md, rendered, with a switch between the two. */
const Overview = ({ project }: { project: string }) => {
  const [file, setFile] = useState('README.md');
  const data = useLive<{ content: string } | Missing>(`/api/projects/${encodeURIComponent(project)}/files/${file}`);

  return (
    <section className="card">
      <div className="card-bar">
        <fieldset aria-label="Choose file" className="switch">
          {FILES.map((name) => (
            <button key={name} type="button" className={name === file ? 'active' : ''} onClick={() => setFile(name)}>
              {name}
            </button>
          ))}
        </fieldset>
      </div>
      <div className="card-body">
        {data &&
          ('error' in data ? (
            <p className="muted">{data.error}</p>
          ) : (
            <Markdown source={data.content} project={project} />
          ))}
      </div>
    </section>
  );
};

export { Overview };
