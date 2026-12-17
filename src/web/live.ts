import { useEffect, useState } from 'react';

/** One connection for the whole page; the server sends a message for every file change. */
const events = new EventSource('/api/events');

/** JSON from the API, fetched again on every change and whenever the connection comes back. */
const useLive = <T>(url: string) => {
  const [data, setData] = useState<T>();

  useEffect(() => {
    const load = () =>
      fetch(url)
        .then((res) => res.json())
        .then(setData);
    load();
    events.addEventListener('open', load);
    events.addEventListener('message', load);
    return () => {
      events.removeEventListener('open', load);
      events.removeEventListener('message', load);
    };
  }, [url]);

  return data;
};

/** Sends JSON to the API. `keepalive` lets a save finish while the page closes. */
const send = (method: string, url: string, body: object) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true });

/** Posts JSON to the API and gives the answer; an error answer throws with its message. */
const post = async (url: string, body: object) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(((await res.json()) as { error: string }).error);
  return res;
};

export { post, send, useLive };
