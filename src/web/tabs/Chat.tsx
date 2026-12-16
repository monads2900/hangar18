import { useEffect, useRef, useState } from 'react';
import type { ChatRow, ChatSummary } from '../../shared/api.js';
import { useLive } from '../live.js';
import { ChatText } from '../Markdown.js';
import { timeAgo } from '../timeAgo.js';

type Tool = Extract<ChatRow, { type: 'tool' }>;

/** A tool call as one line, "Edit app/models/invoice.py +42 −3", that opens to show its details. */
const ToolRow = ({ row }: { row: Tool }) => (
  <details className="tool">
    <summary>
      <svg
        className="chev"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 6l6 6-6 6" />
      </svg>
      <span className="tool-verb">{row.verb}</span>
      <span className="tool-target mono">{row.target}</span>
      <span className={row.error ? 'tool-note failed' : row.note ? 'tool-note' : 'tool-note done'}>
        {row.error ? 'failed' : row.note || '✓'}
      </span>
    </summary>
    {row.details && (
      <pre className="tool-details">
        {row.diff
          ? row.details.split('\n').map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the lines of one diff never move.
              <span key={i} className={line[0] === '+' ? 'add' : line[0] === '-' ? 'del' : ''}>
                {line}
                {'\n'}
              </span>
            ))
          : row.details}
      </pre>
    )}
  </details>
);

/** `claude --resume <id>`, to continue the chat in a terminal; the copy button needs HTTPS or localhost. */
const Resume = ({ id }: { id: string }) => {
  const command = `claude --resume ${id}`;
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(command).then(() => setCopied(true));

  return (
    <span className="resume">
      <code className="mono">{command}</code>
      {isSecureContext && (
        <button type="button" className="icon-button" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      )}
    </span>
  );
};

/** One chat: its title, the resume command and the conversation, scrolled to the end when it opens. */
const Conversation = ({ base, chat }: { base: string; chat: ChatSummary }) => {
  const rows = useLive<ChatRow[]>(`${base}/${chat.id}`);
  const loaded = rows !== undefined;
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!loaded) return;
    // The chat scrolls on its own in a wide window, and with the page on a phone.
    const chat = box.current as HTMLElement;
    chat.scrollTop = chat.scrollHeight;
    scrollTo(0, document.body.scrollHeight);
  }, [loaded]);

  return (
    <section ref={box} className="chat">
      <div className="chat-head">
        <div>
          <h2>{chat.title}</h2>
          <span className="muted">Last active {timeAgo(chat.lastModified, Date.now())}</span>
        </div>
        <Resume id={chat.id} />
      </div>
      {rows?.map((row, i) => {
        // Rows only get added at the end, so their place is a stable key.
        const key = `${i}-${row.type}`;
        if (row.type === 'tool') return <ToolRow key={key} row={row} />;
        if (row.type === 'user')
          return (
            <div key={key} className="bubble">
              <ChatText source={row.text} />
            </div>
          );
        return <ChatText key={key} source={row.text} />;
      })}
    </section>
  );
};

/** The project's Claude Code sessions, last active first, and the open one; the newest when none is picked. */
const Chat = ({ project, id }: { project: string; id: string }) => {
  const base = `/api/projects/${encodeURIComponent(project)}/chats`;
  const chats = useLive<ChatSummary[]>(base);
  if (!chats) return null;
  const chat = chats.find((c) => c.id === id) ?? chats[0];

  return (
    <div className="chat-layout">
      <aside className="chat-list">
        <span className="label">Chats</span>
        <nav aria-label="Chats">
          {chats.map((c) => (
            <a
              key={c.id}
              href={`#/${encodeURIComponent(project)}/chat/${c.id}`}
              className={c.id === chat?.id ? 'active' : ''}
            >
              <span className="chat-title">{c.title}</span>
              <span className="muted">{timeAgo(c.lastModified, Date.now())}</span>
            </a>
          ))}
        </nav>
        <p className="intro">
          These are the Claude Code sessions saved for this project folder. hangar18 stores nothing.
        </p>
      </aside>
      {chat ? (
        <Conversation key={chat.id} base={base} chat={chat} />
      ) : (
        <p className="muted">No chats yet. Chats you have with Claude Code in this project's folder show up here.</p>
      )}
    </div>
  );
};

export { Chat };
