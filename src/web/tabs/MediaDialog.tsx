import { useEffect, useRef, useState } from 'react';

type Props = { image: File; onSave: (title: string) => void; onClose: () => void };

/** Popup for a dropped image: a preview and the title it is saved as. */
const MediaDialog = ({ image, onSave, onClose }: Props) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState(image.name.replace(/\.[^.]+$/, ''));
  const [preview] = useState(() => URL.createObjectURL(image));
  useEffect(() => {
    dialog.current?.showModal();
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  return (
    <dialog ref={dialog} className="dialog card" onClose={onClose}>
      <form method="dialog" onSubmit={() => onSave(title)}>
        <img className="dialog-preview" src={preview} alt="" />
        <label className="field">
          <span className="label">Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <div className="dialog-buttons">
          <button type="button" className="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="submit" className="button accent">
            Save to media
          </button>
        </div>
      </form>
    </dialog>
  );
};

export { MediaDialog };
