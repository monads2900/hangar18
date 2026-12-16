import { useState } from 'react';
import type { ProjectSummary } from '../shared/api.js';

type Props = { projects: ProjectSummary[]; active: string; pinned: boolean };

/**
 * A thin bar along the left edge that opens over the page on hover. The caret pins it open (touch screens have no
 * hover); picking a project unpins it. Projects come last edited first.
 */
const ProjectRail = ({ projects, active, pinned: startPinned }: Props) => {
  const [pinned, setPinned] = useState(startPinned);

  return (
    <div className="rail-space">
      <nav aria-label="Projects" className={pinned ? 'rail open' : 'rail'}>
        <div className="rail-panel">
          <div className="rail-title">Projects · last edited</div>
          <div className="rail-list">
            {projects.map(({ name }) => (
              <a
                key={name}
                href={`#/${encodeURIComponent(name)}`}
                className={name === active ? 'item active' : 'item'}
                onClick={() => setPinned(false)}
              >
                {name}
              </a>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="rail-handle"
          onClick={() => setPinned(!pinned)}
          aria-label={pinned ? 'Collapse project menu' : 'Keep project menu open'}
        >
          <svg
            className="caret"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
      </nav>
    </div>
  );
};

export { ProjectRail };
