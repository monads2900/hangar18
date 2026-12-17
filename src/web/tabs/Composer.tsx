import { type ClipboardEvent, type DragEvent, type KeyboardEvent, useState } from 'react';

type Attachment = { name: string; path: string };

/** Saves a file for the prompt on the server and gives where it is, for Claude to read. */
const upload = async (file: File): Promise<Attachment> => {
  const res = await fetch(`/api/attachments?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file });
  return { name: file.name, path: ((await res.json()) as { path: string }).path };
};

/** The prompt as Claude Code gets it: the text, then the attached files' paths, as you'd give them in a terminal. */
const withAttachments = (text: string, attachments: Attachment[]) =>
  attachments.length ? `${text}\n\nAttached files:\n${attachments.map((a) => `- ${a.path}`).join('\n')}` : text;

/** Enter sends where there is a keyboard (a device that can hover); a phone's Enter key makes a new line. */
const enterSends = (e: KeyboardEvent) => e.key === 'Enter' && !e.shiftKey && matchMedia('(hover: hover)').matches;

const svg = (d: string) => (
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
    <path d={d} />
  </svg>
);

const ICONS = {
  send: svg('M5 12h14M13 6l6 6-6 6'),
  stop: svg('M7 7h10v10H7z'),
  attach: svg('M21 11.5l-8.5 8.5a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L10.2 17.7a1.7 1.7 0 0 1-2.4-2.4L15.5 7.6'),
};

type Props = { running: boolean; onSend: (prompt: string) => Promise<void>; onStop: () => void };

/**
 * The prompt: plain text, with files pasted or dropped in the text, or picked with the paperclip. Each file is saved on the server
 * and the prompt lists its path, so Claude reads it (images, PDFs, text). While the chat runs the Send button is a
 * Stop button, and nothing sends.
 */
const Composer = ({ running, onSend, onStop }: Props) => {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);

  const attach = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    try {
      const added = await Promise.all(files.map(upload));
      setAttachments((current) => [...current, ...added]);
    } catch (error) {
      alert(error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  };

  const send = async () => {
    if (running || busy || !text.trim()) return;
    setBusy(true);
    try {
      await onSend(withAttachments(text, attachments));
      setText('');
      setAttachments([]);
    } catch (error) {
      alert(error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!enterSends(e)) return;
    e.preventDefault();
    send();
  };

  // Pasted files are attached; pasted text goes in as usual.
  const onPaste = (e: ClipboardEvent) => {
    const files = [...e.clipboardData.files];
    if (!files.length) return;
    e.preventDefault();
    attach(files);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    attach([...e.dataTransfer.files]);
  };

  return (
    <div className="composer">
      {attachments.length > 0 && (
        <ul className="composer-files" aria-label="Attached files">
          {attachments.map((a) => (
            <li key={a.path} className="composer-file">
              <span>{a.name}</span>
              <button
                type="button"
                className="composer-file-remove"
                aria-label={`Remove ${a.name}`}
                onClick={() => setAttachments(attachments.filter((other) => other !== a))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="composer-attach" aria-label="Attach files">
        {ICONS.attach}
        <input
          type="file"
          className="composer-attach-input"
          multiple
          onChange={(e) => {
            attach([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
      </label>
      <textarea
        aria-label="Message Claude"
        placeholder="Message Claude"
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
      />
      <span className="composer-hint muted">
        {running ? 'Claude is working…' : 'Enter to send · Shift+Enter for a new line · paste or drop files'}
      </span>
      {running ? (
        <button type="button" className="button danger composer-send" aria-label="Stop" onClick={onStop}>
          <span className="composer-send-label">Stop</span>
          {ICONS.stop}
        </button>
      ) : (
        <button type="button" className="button accent composer-send" aria-label="Send" disabled={busy} onClick={send}>
          <span className="composer-send-label">Send</span>
          {ICONS.send}
        </button>
      )}
    </div>
  );
};

export { Composer };
