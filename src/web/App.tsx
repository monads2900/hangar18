import { useEffect, useState } from 'react';
import type { ProjectSummary } from '../shared/api.js';
import { useLive } from './live.js';
import { ProjectHeader } from './ProjectHeader.js';
import { ProjectRail } from './ProjectRail.js';

/** Routes are hashes: `#/<project>/<tab>`. The home page is `#/` (or no hash). */
const readRoute = () => {
  const [name = '', tab = ''] = location.hash.slice(2).split('/').map(decodeURIComponent);
  return { name, tab };
};

const useRoute = () => {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  return route;
};

const App = () => {
  const projects = useLive<ProjectSummary[]>('/api/projects');
  const { name, tab } = useRoute();
  if (!projects) return null;

  // Home shows the last edited project with the menu open.
  const project = projects.find((p) => p.name === name) ?? projects[0];
  if (!project) return <p className="empty muted">No projects registered yet. Ask Claude to register one.</p>;

  return (
    <div className="layout">
      <ProjectRail projects={projects} active={project.name} pinned={!name} />
      <div className="page">
        <ProjectHeader project={project} tab={tab || 'overview'} />
        <main className="content" />
      </div>
    </div>
  );
};

export { App };
