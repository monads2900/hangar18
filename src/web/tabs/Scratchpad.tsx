import { useEffect, useRef, useState } from 'react';
import type { Missing } from '../../shared/api.js';
import { Editor } from '../Editor.js';
import { send, useLive } from '../live.js';

const TITLE = '# Scratchpad';

/** Saves at most this often while typing. */
const SAVE_AFTER = 10_000;

const withoutTitle = (content: string) => content.replace(/^# .*\n+/, '');

/** SCRATCHPAD.md as one document, in rich text or markdown, saved while typing. */
const Scratchpad = ({ project }: { project: string }) => {
  const url = `/api/projects/${encodeURIComponent(project)}/files/SCRATCHPAD.md`;
  const data = useLive<{ content: string } | Missing>(url);
  const [mode, setMode] = useState<'rich' | 'markdown'>('rich');
  // Bumped when the file changed elsewhere, so the editor starts again from the new content.
  const [version, setVersion] = useState(0);
  const body = useRef('');
  const known = useRef<string>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const save = () => {
    timer.current = undefined;
    known.current = `${`${TITLE}\n\n${body.current}`.trim()}\n`;
    send('PUT', url, { content: known.current });
  };

  const change = (markdown: string) => {
    body.current = markdown;
    timer.current ??= setTimeout(save, SAVE_AFTER);
  };

  // Take changes made elsewhere (Claude, an editor over SSH), unless an edit is waiting to be saved.
  useEffect(() => {
    if (!data || 'error' in data || data.content === known.current || timer.current) return;
    known.current = data.content;
    body.current = withoutTitle(data.content);
    setVersion((v) => v + 1);
  }, [data]);

  // Save a waiting edit when leaving the tab or closing the page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once; save only reads refs and the url, fixed per project.
  useEffect(() => {
    const flush = () => {
      clearTimeout(timer.current);
      if (timer.current) save();
    };
    addEventListener('pagehide', flush);
    return () => {
      removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  if (!data) return null;
  if ('error' in data) return <p className="muted">{data.error}</p>;

  return (
    <section className="card">
      <div className="card-bar">
        <fieldset aria-label="Editor mode" className="switch">
          <button type="button" className={mode === 'rich' ? 'active' : ''} onClick={() => setMode('rich')}>
            Rich text
          </button>
          <button type="button" className={mode === 'markdown' ? 'active' : ''} onClick={() => setMode('markdown')}>
            Markdown
          </button>
        </fieldset>
        <span className="chip mono">SCRATCHPAD.md</span>
      </div>
      {mode === 'rich' ? (
        <Editor key={version} project={project} markdown={body.current} levels={[2, 3, 4]} onChange={change} />
      ) : (
        <textarea
          key={version}
          className="source"
          aria-label="Scratchpad"
          defaultValue={body.current}
          onChange={(e) => change(e.target.value)}
        />
      )}
    </section>
  );
};

export { Scratchpad };
