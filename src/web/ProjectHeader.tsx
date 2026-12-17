import type { ProjectSummary } from '../shared/api.js';

const TABS = ['Overview', 'Chat', 'Features', 'Bugs', 'Changelog', 'Scratchpad', 'Media'];

type Props = { project: ProjectSummary; tab: string };

/** Scrolls the tab row sideways to the active tab, which on a phone may sit past the edge. */
const showTab = (tab: HTMLAnchorElement | null) => tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

/** Project name, repo and staging links, and the tabs; pinned at the top on a phone. */
const ProjectHeader = ({ project, tab }: Props) => (
  <header className="header">
    <div className="header-inner">
      <div className="header-top">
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
