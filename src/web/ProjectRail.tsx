import type { ProjectSummary } from '../shared/api.js';

type Props = { projects: ProjectSummary[]; active: string; pinned: boolean; setPinned: (pinned: boolean) => void };

/**
 * A thin bar along the left edge with the logo, that opens over the page on hover. The caret pins it open (touch
 * screens have no hover); picking a project unpins it. Projects come last edited first. On a phone there is no bar:
 * the menu is a full page, opened from the header's menu button, with a close button.
 */
const ProjectRail = ({ projects, active, pinned, setPinned }: Props) => (
  <div className="rail-space">
    <nav aria-label="Projects" className={pinned ? 'rail open' : 'rail'}>
      <div className="rail-top">
        <a href="#/" className="rail-logo">
          <svg width="22" height="22" viewBox="14 22 92 92" role="img" aria-label="hangar18 home">
            <path d="M30 88 V60 A30 30 0 0 1 90 60 V88 M30 92 H90" />
          </svg>
        </a>
        {/* "18" turned a quarter clockwise; the logo link already names the app for screen readers. */}
        <span className="rail-name" aria-hidden="true">
          hangar<span>18</span>
        </span>
        <button type="button" className="rail-close" aria-label="Close project menu" onClick={() => setPinned(false)}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <span className="label rail-label">Last edited</span>
      <div className="rail-body">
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
      </div>
    </nav>
  </div>
);

export { ProjectRail };
