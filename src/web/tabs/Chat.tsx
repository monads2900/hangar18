import { Fragment, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import type { Approval, ChatRow, ChatSummary, Choice } from '../../shared/api.js';
import { post, useLive } from '../live.js';
import { ChatText } from '../Markdown.js';
import { timeAgo, whenGroup } from '../timeAgo.js';
import { Composer } from './Composer.js';

type Tool = Extract<ChatRow, { type: 'tool' }>;

/** A tool call's details: command output or a file's contents, or a diff with its added and removed lines in color. */
const Details = ({ text, diff }: { text: string; diff: boolean }) => (
  <pre className="tool-details">
    {diff
      ? text.split('\n').map((line, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the lines of one diff never move.
          <span key={i} className={line[0] === '+' ? 'add' : line[0] === '-' ? 'del' : ''}>
            {line}
            {'\n'}
          </span>
        ))
      : text}
  </pre>
);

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
    {row.details && <Details text={row.details} diff={row.diff} />}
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

/** How far above a prompt the chat stops when it jumps there: the bubble's scroll-margin-top. */
const MARGIN = 12;

/** The user's own prompts in a chat, top to bottom. */
const prompts = (box: HTMLElement) => [...box.querySelectorAll<HTMLElement>('.bubble')];

const atBottom = (box: HTMLElement) => box.scrollHeight - box.scrollTop - box.clientHeight < 24;

const toTop = (box: HTMLElement) => box.scrollTo({ top: 0, behavior: 'smooth' });

const toBottom = (box: HTMLElement) => box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });

/** Scrolls a prompt to the top of the chat and flashes its outline for a second. */
const show = (prompt: HTMLElement) => {
  prompt.scrollIntoView({ behavior: 'smooth', block: 'start' });
  prompt.animate([{ borderColor: '#8088ff', boxShadow: '0 0 0 3px rgba(128, 136, 255, 0.35)' }, {}], 1000);
};

/** The last prompt that starts above the top of the chat. */
const toPrevious = (box: HTMLElement) => {
  const prompt = prompts(box).findLast((p) => p.offsetTop < box.scrollTop + MARGIN - 2);
  if (prompt) show(prompt);
};

/** The first prompt that starts below the top of the chat; the end of the chat when none can scroll up to the top. */
const toNext = (box: HTMLElement) => {
  const prompt = prompts(box).find((p) => p.offsetTop > box.scrollTop + MARGIN + 2);
  if (prompt && !atBottom(box)) show(prompt);
  else toBottom(box);
};

/** Where the chat is scrolled to: at the end or not, and how many of its prompts are at or above the top. */
const measure = (box: HTMLElement) => {
  const list = prompts(box);
  return {
    end: atBottom(box),
    passed: list.filter((p) => p.offsetTop <= box.scrollTop + MARGIN + 2).length,
    total: list.length,
  };
};

const JUMPS = [
  { label: 'Jump to top', keys: 'Alt+Home', go: toTop, icon: 'M6 5h12M12 9v11M7 14l5-5 5 5' },
  { label: 'Previous prompt', keys: 'Alt+↑', go: toPrevious, icon: 'M6 15l6-6 6 6' },
  { label: 'Next prompt', keys: 'Alt+↓', go: toNext, icon: 'M6 9l6 6 6-6' },
  { label: 'Jump to latest', keys: 'Alt+End', go: toBottom, icon: 'M6 19h12M12 15V4M7 10l5 5 5-5' },
];

const KEYS: Record<string, (box: HTMLElement) => void> = {
  Home: toTop,
  ArrowUp: toPrevious,
  ArrowDown: toNext,
  End: toBottom,
};

const Arrow = ({ path }: { path: string }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
);

/**
 * A pill at the bottom right of the chat to jump to the top, the previous or next prompt, and the latest message,
 * also with Alt and Home, the arrows or End. A dot on the latest button says new output came in below. The chat
 * opens at the end and stays there while output comes in. On a phone, at the end it's one round button for the
 * previous prompt.
 */
const Jump = ({ box, rows }: { box: RefObject<HTMLDivElement | null>; rows: number }) => {
  const [where, setWhere] = useState({ end: true, passed: 0, total: 0 });
  const [newBelow, setNewBelow] = useState(false);
  const end = useRef(true);
  const opened = useRef(false);

  useEffect(() => {
    const chat = box.current as HTMLDivElement;
    const onScroll = () => {
      const now = measure(chat);
      end.current = now.end;
      setWhere(now);
      if (now.end) setNewBelow(false);
    };
    const onKey = (e: KeyboardEvent) => {
      const go = KEYS[e.key];
      if (!e.altKey || !go) return;
      e.preventDefault();
      go(chat);
    };
    chat.addEventListener('scroll', onScroll);
    addEventListener('keydown', onKey);
    return () => {
      chat.removeEventListener('scroll', onScroll);
      removeEventListener('keydown', onKey);
    };
  }, [box]);

  useEffect(() => {
    if (rows === 0) return;
    const chat = box.current as HTMLDivElement;
    if (!opened.current || end.current) chat.scrollTop = chat.scrollHeight;
    else setNewBelow(true);
    opened.current = true;
    setWhere(measure(chat));
  }, [box, rows]);

  const count = where.end ? where.total : where.passed || '–';
  return (
    <div className={where.end ? 'jump at-end' : 'jump'}>
      <div role="toolbar" aria-label="Jump through this chat" aria-orientation="vertical" className="jump-pill">
        {JUMPS.map(({ label, keys, go, icon }, i) => (
          <Fragment key={label}>
            {i === 2 && (
              <span className="jump-count mono" aria-live="polite">
                {count} / {where.total}
              </span>
            )}
            <button
              type="button"
              className="jump-button"
              aria-label={label}
              title={`${label} (${keys})`}
              onClick={() => go(box.current as HTMLDivElement)}
            >
              <Arrow path={icon} />
              {go === toBottom && newBelow && <span className="jump-dot" />}
            </button>
          </Fragment>
        ))}
      </div>
      <button
        type="button"
        className="jump-button jump-mini"
        aria-label="Previous prompt"
        onClick={() => toPrevious(box.current as HTMLDivElement)}
      >
        <Arrow path="M6 15l6-6 6 6" />
      </button>
    </div>
  );
};

const icon = (paths: string[]) => (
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
    {paths.map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);

const CHATS_ICON = ['M8 9h8M8 13h5', 'M20 15a2 2 0 0 1-2 2H9l-5 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z'];
const PLUS_ICON = ['M12 5v14M5 12h14'];
const CLOSE_ICON = ['M6 6l12 12M18 6L6 18'];

/** Where a chat is: waiting for approval, running, failed and why, or when it was last active. */
const Status = ({ chat }: { chat: ChatSummary }) => {
  if (chat.approvals.length) return <span className="chat-status waiting">Waiting for your approval</span>;
  if (chat.running) return <span className="chat-status running">Running…</span>;
  if (chat.error) return <span className="chat-status failed">Failed: {chat.error}</span>;
  return <span className="muted">Last active {timeAgo(chat.lastModified, Date.now())}</span>;
};

type HeadProps = {
  project: string;
  title: string;
  status: ReactNode;
  resume: ReactNode;
  waiting: number;
  openList: () => void;
};

/**
 * The title row; on a phone the chat bar, with the chat list and New chat buttons in the column on the right, and on
 * New chat the number of chats waiting for approval.
 */
const ChatHead = ({ project, title, status, resume, waiting, openList }: HeadProps) => (
  <div className="chat-head">
    <div className="chat-head-title">
      <h2>{title}</h2>
      {status}
    </div>
    {resume}
    <div className="chat-head-buttons">
      <button type="button" className="chat-list-button" aria-label="All chats" onClick={openList}>
        {icon(CHATS_ICON)}
      </button>
      <a href={`#/${encodeURIComponent(project)}/chat/new`} className="chat-list-button accent" aria-label="New chat">
        {icon(PLUS_ICON)}
        {waiting > 0 && (
          <span className="chat-count" title={`${waiting} waiting for approval`}>
            {waiting}
          </span>
        )}
      </a>
    </div>
  </div>
);

/** A permission prompt in the chat: what Claude wants to do, and Allow once, Allow for this chat or Deny. */
const ApprovalCard = ({ url, approval }: { url: string; approval: Approval }) => {
  const answer = (choice: Choice) => post(`${url}/${approval.id}`, { choice });
  return (
    <div role="alert" className="approval">
      <div className="approval-title">{approval.title}</div>
      {approval.details ? (
        <Details text={approval.details} diff={approval.diff} />
      ) : (
        <pre className="tool-details">{approval.target}</pre>
      )}
      <div className="actions">
        <button type="button" className="button accent" onClick={() => answer('once')}>
          Allow once
        </button>
        {approval.forChat && (
          <button type="button" className="button" onClick={() => answer('chat')}>
            Allow for this chat
          </button>
        )}
        <button type="button" className="button plain deny" onClick={() => answer('deny')}>
          Deny
        </button>
      </div>
    </div>
  );
};

type ConversationProps = { project: string; base: string; chat: ChatSummary; waiting: number; openList: () => void };

/** One chat: its title, the resume command, the conversation with the jump pill beside it, and the prompt. */
const Conversation = ({ project, base, chat, waiting, openList }: ConversationProps) => {
  const rows = useLive<ChatRow[]>(`${base}/${chat.id}`);
  const box = useRef<HTMLDivElement>(null);

  return (
    <section className="chat">
      <ChatHead
        project={project}
        title={chat.title}
        status={<Status chat={chat} />}
        resume={<Resume id={chat.id} />}
        waiting={waiting}
        openList={openList}
      />
      <div className="chat-pane">
        <div ref={box} className="chat-scroll">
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
          {chat.approvals.slice(0, 1).map((approval) => (
            <ApprovalCard key={approval.id} url={`${base}/${chat.id}/approvals`} approval={approval} />
          ))}
        </div>
        <Jump box={box} rows={(rows?.length ?? 0) + chat.approvals.length} />
      </div>
      <Composer
        running={chat.running}
        onSend={async (prompt) => {
          await post(`${base}/${chat.id}`, { prompt });
        }}
        onStop={() => post(`${base}/${chat.id}/stop`, {})}
      />
    </section>
  );
};

/** A chat not started yet: the first prompt starts Claude Code in the project's folder, and opens the chat. */
type NewChatProps = { project: string; base: string; waiting: number; openList: () => void };

const NewChat = ({ project, base, waiting, openList }: NewChatProps) => (
  <section className="chat">
    <ChatHead
      project={project}
      title="New chat"
      status={<span className="muted">Claude Code in this project's folder</span>}
      resume={null}
      waiting={waiting}
      openList={openList}
    />
    <div className="chat-pane" />
    <Composer
      running={false}
      onSend={async (prompt) => {
        const { id } = (await (await post(base, { prompt })).json()) as { id: string };
        location.hash = `#/${encodeURIComponent(project)}/chat/${id}`;
      }}
      onStop={() => undefined}
    />
  </section>
);

const GROUPS = ['Waiting for you', 'Today', 'This week', 'Earlier'];

/** A chat's group in the list: waiting for approval first, then by when it was last active. */
const groupOf = (chat: ChatSummary, now: number) =>
  chat.approvals.length ? 'Waiting for you' : whenGroup(chat.lastModified, now);

/**
 * The project's Claude Code sessions, last active first, and the open one; the newest when none is picked.
 * The list and the chat scroll on their own. On a phone the list is a full page, opened from the button at the top
 * right of the chat, with a search and the chats grouped by when they were last active; picking a chat closes it.
 */
const Chat = ({ project, id }: { project: string; id: string }) => {
  const base = `/api/projects/${encodeURIComponent(project)}/chats`;
  const chats = useLive<ChatSummary[]>(base);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  if (!chats) return null;
  // A chat just started is running before its session file shows up in the list.
  const started = { id, title: 'New chat', lastModified: Date.now(), running: true, error: '', approvals: [] };
  const chat = id === 'new' ? undefined : id ? (chats.find((c) => c.id === id) ?? started) : chats[0];
  const now = Date.now();
  const waiting = chats.filter((c) => c.approvals.length).length;
  const shown = chats.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="chat-layout">
      <aside className={open ? 'chat-list open' : 'chat-list'}>
        <div className="chat-list-head">
          <button
            type="button"
            className="chat-list-button chat-list-close"
            aria-label="Close chat list"
            onClick={() => setOpen(false)}
          >
            {icon(CLOSE_ICON)}
          </button>
          <h2>
            Chats <span className="muted chat-list-project">· {project}</span>
          </h2>
          <a
            href={`#/${encodeURIComponent(project)}/chat/new`}
            className="chat-list-button accent"
            aria-label="New chat"
            onClick={() => setOpen(false)}
          >
            {icon(PLUS_ICON)}
          </a>
        </div>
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
            const items = shown.filter((c) => groupOf(c, now) === group);
            return (
              items.length > 0 && (
                <section key={group}>
                  <h3 className="chat-group">{group}</h3>
                  {items.map((c) => (
                    <a
                      key={c.id}
                      href={`#/${encodeURIComponent(project)}/chat/${c.id}`}
                      className={[c.id === chat?.id && 'active', c.approvals.length && 'waiting']
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setOpen(false)}
                    >
                      <span className="chat-title">{c.title}</span>
                      <span className="muted">
                        {c.approvals.length ? 'Waiting for approval' : timeAgo(c.lastModified, now)}
                      </span>
                    </a>
                  ))}
                </section>
              )
            );
          })}
          {shown.length === 0 && query && <p className="muted chat-none">No chats match "{query}".</p>}
          <p className="intro">
            These are the Claude Code sessions saved for this project folder. hangar18 stores nothing.
          </p>
        </nav>
      </aside>
      {chat ? (
        <Conversation
          key={chat.id}
          project={project}
          base={base}
          chat={chat}
          waiting={waiting}
          openList={() => setOpen(true)}
        />
      ) : (
        <NewChat project={project} base={base} waiting={waiting} openList={() => setOpen(true)} />
      )}
    </div>
  );
};

export { Chat };
