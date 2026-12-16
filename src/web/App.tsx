import { useEffect, useState } from 'react';
import type { HealthResponse } from '../shared/api.js';

type State = { kind: 'loading' } | { kind: 'ok'; health: HealthResponse } | { kind: 'error'; message: string };

const App = () => {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<HealthResponse>;
      })
      .then((health) => setState({ kind: 'ok', health }))
      .catch((err: unknown) => setState({ kind: 'error', message: String(err) }));
  }, []);

  return (
    <main className="splash">
      <h1>Hangar 18</h1>
      <p className="muted">Projects and Claude Code chats, straight from the files.</p>
      <p className="status mono">
        {state.kind === 'loading' && 'Connecting…'}
        {state.kind === 'ok' && <span className="ok">● server {state.health.version}</span>}
        {state.kind === 'error' && <span className="warn">● server unreachable ({state.message})</span>}
      </p>
    </main>
  );
};

export { App };
