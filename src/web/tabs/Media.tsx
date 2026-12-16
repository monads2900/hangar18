import { useEffect, useRef, useState } from 'react';
import { MEDIA_TYPES, type MediaFile } from '../../shared/api.js';
import { send, useLive } from '../live.js';
import { mediaUrl } from '../Markdown.js';
import { timeAgo } from '../timeAgo.js';
import { useVisibleRows, useWidth } from '../virtual.js';
import { MediaDialog } from './MediaDialog.js';
import { TabHead } from './TabHead.js';

type View = 'grid' | 'list';

/** Grid: cards at least this wide, this far apart, with a caption of this height. List: rows of this height. */
const CARD_WIDTH = 232;
const GAP = 12;
const CAPTION = 52;
const ROW = 52;
/** Below this width (phones) the grid has two columns of taller thumbnails. */
const NARROW = 560;

const TRASH = 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3';

const Trash = () => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={TRASH} />
  </svg>
);

const GridIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="4" y="4" width="7" height="7" rx="1.5" />
    <rect x="13" y="4" width="7" height="7" rx="1.5" />
    <rect x="4" y="13" width="7" height="7" rx="1.5" />
    <rect x="13" y="13" width="7" height="7" rx="1.5" />
  </svg>
);

const ListIcon = () => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
  </svg>
);

/** The title an image was saved under: its file name without the extension. */
const titleOf = (file: string) => file.replace(/\.[^.]+$/, '');

type ItemProps = {
  url: string;
  media: MediaFile;
  view: View;
  selecting: boolean;
  selected: boolean;
  onToggle: () => void;
  onDelete: () => void;
};

/** One image: a card in the grid, a row in the list. Select mode swaps the trash button for a checkbox. */
const MediaItem = ({ url, media, view, selecting, selected, onToggle, onDelete }: ItemProps) => {
  const title = titleOf(media.file);
  const check = (
    <label className="media-check">
      <input
        type="checkbox"
        className="media-checkbox"
        checked={selected}
        onChange={onToggle}
        aria-label={`Select ${title}`}
      />
    </label>
  );
  const trash = (
    <button type="button" className="media-delete" onClick={onDelete} aria-label={`Delete ${title}`}>
      <Trash />
    </button>
  );

  return (
    <div className={`media-${view === 'grid' ? 'card' : 'row'}${selected ? ' selected' : ''}`}>
      {selecting && check}
      <a className="media-thumb" href={url} target="_blank" rel="noreferrer">
        <img src={url} alt="" decoding="async" />
      </a>
      <span className="media-caption">
        <span className="media-title mono">{title}</span>
        <span className="media-when muted">{timeAgo(media.addedAt, Date.now())}</span>
      </span>
      {!selecting && trash}
    </div>
  );
};

type GalleryProps = {
  project: string;
  media: MediaFile[];
  view: View;
  selecting: boolean;
  selected: string[];
  onToggle: (file: string) => void;
  onDelete: (file: string) => void;
};

/** The images as a grid or a list; only the rows on screen are drawn, so a long list stays fast. */
const Gallery = ({ project, media, view, selecting, selected, onToggle, onDelete }: GalleryProps) => {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const narrow = width < NARROW;
  const grid = view === 'grid';
  const columns = !grid ? 1 : narrow ? 2 : Math.max(1, Math.floor((width + GAP) / (CARD_WIDTH + GAP)));
  const gap = grid ? GAP : 0;
  const thumb = ((width - gap * (columns - 1)) / columns) * (narrow ? 3 / 4 : 10 / 16);
  const rowHeight = grid ? thumb + CAPTION + gap : ROW;
  const rows = Math.ceil(media.length / columns);
  const { first, last } = useVisibleRows(box, rowHeight, rows);

  return (
    <div ref={box} className={grid ? 'gallery' : 'gallery card'}>
      {width > 0 && (
        <div
          className="gallery-rows"
          style={{
            height: rows * rowHeight - gap,
            paddingTop: first * rowHeight,
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gridAutoRows: rowHeight - gap,
            gap,
          }}
        >
          {media.slice(first * columns, last * columns).map((m) => (
            <MediaItem
              key={m.file}
              url={`${mediaUrl(project)}/${encodeURIComponent(m.file)}`}
              media={m}
              view={view}
              selecting={selecting}
              selected={selected.includes(m.file)}
              onToggle={() => onToggle(m.file)}
              onDelete={() => onDelete(m.file)}
            />
          ))}
        </div>
      )}
    </div>
  );
};

/** Dropped files that are images of a type the server saves. */
const imagesIn = (files: FileList | undefined) => [...(files ?? [])].filter((file) => file.type in MEDIA_TYPES);

/**
 * The images in `.hangar18/media/`. Dropping an image anywhere on the page asks for its title and saves it under
 * that name; several dropped at once are asked one by one.
 */
const Media = ({ project }: { project: string }) => {
  const url = mediaUrl(project);
  const media = useLive<MediaFile[]>(url);
  const [view, setView] = useState<View>('grid');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  // Every dropped image, and how many of them were saved or skipped: the popup shows the next one.
  const [dropped, setDropped] = useState<File[]>([]);
  const [done, setDone] = useState(0);

  useEffect(() => {
    const allow = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      const images = imagesIn(e.dataTransfer?.files);
      setDropped((files) => [...files, ...images]);
    };
    addEventListener('dragover', allow);
    addEventListener('drop', drop);
    return () => {
      removeEventListener('dragover', allow);
      removeEventListener('drop', drop);
    };
  }, []);

  if (!media) return null;

  const image = dropped[done];
  const save = (file: File, title: string) =>
    fetch(`${url}?title=${encodeURIComponent(title)}`, {
      method: 'POST',
      headers: { 'Content-Type': file.type },
      body: file,
    });
  const remove = (files: string[], question: string) => {
    if (!confirm(question)) return;
    send('DELETE', url, { files });
    setSelected([]);
    setSelecting(false);
  };
  const toggle = (file: string) =>
    setSelected(selected.includes(file) ? selected.filter((f) => f !== file) : [...selected, file]);
  const allSelected = media.length > 0 && selected.length === media.length;

  return (
    <>
      <TabHead
        label={selecting ? `${selected.length} selected` : `Media · ${media.length}`}
        file=".hangar18/media"
        intro="Drop an image anywhere on this page to add it. Images pasted into features, bugs and the scratchpad are saved here too."
      />
      <div className="actions">
        {selecting && (
          <>
            <button
              type="button"
              className="button plain"
              onClick={() => setSelected(allSelected ? [] : media.map((m) => m.file))}
            >
              {allSelected ? 'Clear' : 'Select all'}
            </button>
            <button
              type="button"
              className="button danger"
              disabled={selected.length === 0}
              onClick={() =>
                remove(selected, `Delete ${selected.length} ${selected.length === 1 ? 'image' : 'images'}?`)
              }
            >
              <Trash /> Delete {selected.length}
            </button>
          </>
        )}
        <button
          type="button"
          className={selecting ? 'button accent' : 'button'}
          aria-pressed={selecting}
          onClick={() => {
            setSelecting(!selecting);
            setSelected([]);
          }}
        >
          {selecting ? 'Done' : 'Select'}
        </button>
        <fieldset aria-label="View" className="switch">
          <button
            type="button"
            className={view === 'grid' ? 'active' : ''}
            aria-label="Grid view"
            aria-pressed={view === 'grid'}
            onClick={() => setView('grid')}
          >
            <GridIcon />
          </button>
          <button
            type="button"
            className={view === 'list' ? 'active' : ''}
            aria-label="List view"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            <ListIcon />
          </button>
        </fieldset>
      </div>
      {media.length === 0 ? (
        <p className="media-empty muted">No media yet. Drop an image anywhere on this page to add one.</p>
      ) : (
        <Gallery
          project={project}
          media={media}
          view={view}
          selecting={selecting}
          selected={selected}
          onToggle={toggle}
          onDelete={(file) => remove([file], `Delete ${titleOf(file)}?`)}
        />
      )}
      {image && (
        <MediaDialog
          key={done}
          image={image}
          onSave={(title) => save(image, title)}
          onClose={() => setDone(done + 1)}
        />
      )}
    </>
  );
};

export { Media };
