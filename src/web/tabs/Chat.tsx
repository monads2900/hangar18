import { useEffect, useRef, useState } from 'react';
import type { ChatRow, ChatSummary } from '../../shared/api.js';
import { useLive } from '../live.js';
import { ChatText } from '../Markdown.js';
import { timeAgo, whenGroup } from '../timeAgo.js';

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
const Conversation = ({ base, chat, openList }: { base: string; chat: ChatSummary; openList: () => void }) => {
  const rows = useLive<ChatRow[]>(`${base}/${chat.id}`);
  const loaded = rows !== undefined;
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!loaded) return;
    const chat = box.current as HTMLElement;
    chat.scrollTop = chat.scrollHeight;
  }, [loaded]);

  return (
    <section ref={box} className="chat">
      <div className="chat-head">
        <button type="button" className="chat-list-button" aria-label="All chats" onClick={openList}>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M8 9h8M8 13h5" />
            <path d="M20 15a2 2 0 0 1-2 2H9l-5 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z" />
          </svg>
        </button>
        <div className="chat-head-title">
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

const GROUPS = ['Today', 'This week', 'Earlier'];

/**
 * The project's Claude Code sessions, last active first, and the open one; the newest when none is picked.
 * On a phone the list is a full page, opened from the button at the top left of the chat, with a search and the
 * chats grouped by when they were last active; picking a chat closes it.
 */
const Chat = ({ project, id }: { project: string; id: string }) => {
  const base = `/api/projects/${encodeURIComponent(project)}/chats`;
  const chats = useLive<ChatSummary[]>(base);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  if (!chats) return null;
  const chat = chats.find((c) => c.id === id) ?? chats[0];
  const now = Date.now();
  const shown = chats.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="chat-layout">
      <aside className={open ? 'chat-list open' : 'chat-list'}>
        <div className="chat-list-head">
          <button
            type="button"
            className="chat-list-button"
            aria-label="Close chat list"
            onClick={() => setOpen(false)}
          >
            <svg
              width="20"
              height="20"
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
          <h2>
            Chats <span className="muted">· {project}</span>
          </h2>
        </div>
        <span className="label chat-list-label">Chats</span>
        <input
          type="search"
          className="chat-search"
          aria-label="Search chats"
          placeholder="Search chats"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <nav aria-label="Chats">
          {GROUPS.map((group) => {
            const items = shown.filter((c) => whenGroup(c.lastModified, now) === group);
            return (
              items.length > 0 && (
                <section key={group}>
                  <h3 className="chat-group">{group}</h3>
                  {items.map((c) => (
                    <a
                      key={c.id}
                      href={`#/${encodeURIComponent(project)}/chat/${c.id}`}
                      className={c.id === chat?.id ? 'active' : ''}
                      onClick={() => setOpen(false)}
                    >
                      <span className="chat-title">{c.title}</span>
                      <span className="muted">{timeAgo(c.lastModified, now)}</span>
                    </a>
                  ))}
                </section>
              )
            );
          })}
          {shown.length === 0 && query && <p className="muted chat-none">No chats match "{query}".</p>}
        </nav>
        <p className="intro">
          These are the Claude Code sessions saved for this project folder. hangar18 stores nothing.
        </p>
      </aside>
      {chat ? (
        <Conversation key={chat.id} base={base} chat={chat} openList={() => setOpen(true)} />
      ) : (
        <p className="muted">No chats yet. Chats you have with Claude Code in this project's folder show up here.</p>
      )}
    </div>
  );
};

export { Chat };
