import type { ProjectSummary } from '../shared/api.js';

const TABS = ['Overview', 'Chat', 'Features', 'Bugs', 'Changelog', 'Scratchpad', 'Media'];

type Props = { project: ProjectSummary; tab: string; openMenu: () => void };

/** Scrolls the tab row sideways to the active tab, which on a phone may sit past the edge. */
const showTab = (tab: HTMLAnchorElement | null) => tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

/**
 * Project name, repo and staging links, and the tabs; pinned at the top on a phone, where a menu button opens the
 * project list.
 */
const ProjectHeader = ({ project, tab, openMenu }: Props) => (
  <header className="header">
    <div className="header-inner">
      <div className="header-top">
        <button type="button" className="header-menu" aria-label="Projects" onClick={openMenu}>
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
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <h1>{project.name}</h1>
        <div className="header-links">
          {project.repo && (
            <a className="button" href={project.repo} target="_blank" rel="noreferrer">
              Repo
            </a>
          )}
          {project.stagingPort && (
            <a
              className="button accent"
              href={`${location.protocol}//${location.hostname}:${project.stagingPort}`}
              target="_blank"
              rel="noreferrer"
            >
              Staging <span className="mono">:{project.stagingPort}</span> ↗
            </a>
          )}
        </div>
      </div>
      <nav aria-label="Project sections" className="tabs">
        {TABS.map((label) => (
          <a
            key={label}
            href={`#/${encodeURIComponent(project.name)}/${label.toLowerCase()}`}
            className={label.toLowerCase() === tab ? 'tab active' : 'tab'}
            ref={label.toLowerCase() === tab ? showTab : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
    </div>
  </header>
);

export { ProjectHeader };
