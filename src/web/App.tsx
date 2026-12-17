import { useEffect, useState } from 'react';
import type { ProjectSummary } from '../shared/api.js';
import { useLive } from './live.js';
import { ProjectHeader } from './ProjectHeader.js';
import { ProjectRail } from './ProjectRail.js';
import { Changelog } from './tabs/Changelog.js';
import { Chat } from './tabs/Chat.js';
import { Items } from './tabs/Items.js';
import { Media } from './tabs/Media.js';
import { Overview } from './tabs/Overview.js';
import { Scratchpad } from './tabs/Scratchpad.js';

/** Routes are hashes: `#/<project>/<tab>`, and `#/<project>/chat/<id>` for a chat. The home page is `#/` (or no hash). */
const readRoute = () => {
  const [name = '', tab = '', id = ''] = location.hash.slice(2).split('/').map(decodeURIComponent);
  return { name, tab, id };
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

/** Tabs that use the full width; the others are narrower, for reading. */
const WIDE_TABS = ['', 'overview', 'chat', 'media'];

const Tab = ({ project, tab, id }: { project: string; tab: string; id: string }) => {
  if (tab === 'chat') return <Chat project={project} id={id} />;
  if (tab === 'features')
    return (
      <Items
        project={project}
        file="FEATURES.md"
        label="Features"
        intro="Ask Claude to pick up a feature: it takes one from this file and removes it. Finished work is added to CHANGELOG.md."
      />
    );
  if (tab === 'bugs')
    return (
      <Items
        project={project}
        file="BUGS.md"
        label="Bugs"
        intro="Ask Claude to fix a bug: it removes the bug from this file when it is fixed and adds it to CHANGELOG.md."
      />
    );
  if (tab === 'changelog') return <Changelog project={project} />;
  if (tab === 'scratchpad') return <Scratchpad project={project} />;
  if (tab === 'media') return <Media project={project} />;
  return <Overview project={project} />;
};

const App = () => {
  const projects = useLive<ProjectSummary[]>('/api/projects');
  const { name, tab, id } = useRoute();
  // The project menu is pinned open on the home page.
  const [menu, setMenu] = useState(!name);
  useEffect(() => {
    if (!name) setMenu(true);
  }, [name]);
  if (!projects) return null;

  // Home shows the last edited project with the menu open.
  const project = projects.find((p) => p.name === name) ?? projects[0];
  if (!project) return <p className="empty muted">No projects registered yet. Ask Claude to register one.</p>;

  return (
    <div className="layout">
      <ProjectRail projects={projects} active={project.name} pinned={menu} setPinned={setMenu} />
      {/* The Chat tab fills the window, so the chat list and the chat scroll on their own. */}
      <div className={tab === 'chat' ? 'page fill' : 'page'}>
        <ProjectHeader project={project} tab={tab || 'overview'} openMenu={() => setMenu(true)} />
        <main className={WIDE_TABS.includes(tab) ? 'content' : 'content narrow'}>
          <Tab key={project.name} project={project.name} tab={tab} id={id} />
        </main>
      </div>
    </div>
  );
};

export { App };
