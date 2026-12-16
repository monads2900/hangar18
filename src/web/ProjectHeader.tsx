import type { ProjectSummary } from '../shared/api.js';

const TABS = ['Overview', 'Chat', 'Features', 'Bugs', 'Changelog', 'Scratchpad', 'Media'];

type Props = { project: ProjectSummary; tab: string };

/** Project name, repo and staging links, and the tabs. */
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
          >
            {label}
          </a>
        ))}
      </nav>
    </div>
  </header>
);

export { ProjectHeader };
