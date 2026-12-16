import { useEffect, useRef, useState } from 'react';
import type { Item } from '../../shared/api.js';
import { Editor } from '../Editor.js';

type Props = { project: string; item: Item; file: string; onSave: (item: Item) => void; onClose: () => void };

/** Popup to add or edit a feature or bug: a title and a body with H3 and H4 only. */
const ItemDialog = ({ project, item, file, onSave, onClose }: Props) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(item.title);
  const [body, setBody] = useState(item.body);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog ref={dialog} className="dialog card" onClose={onClose}>
      <form method="dialog" onSubmit={() => onSave({ title, body })}>
        <label className="field">
          <span className="label">Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <Editor project={project} markdown={item.body} levels={[3, 4]} onChange={setBody} />
        <div className="dialog-buttons">
          <button type="button" className="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="submit" className="button accent">
            Save to {file}
          </button>
        </div>
      </form>
    </dialog>
  );
};

export { ItemDialog };
