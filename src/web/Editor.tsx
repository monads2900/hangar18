import Image from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { Markdown } from '@tiptap/markdown';
import { EditorContent, type Editor as TiptapEditor, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { mediaUrl, toPaths, toUrls } from './Markdown.js';

type Level = 2 | 3 | 4;

const icon = (path: string) => (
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
    <path d={path} />
  </svg>
);

const editLink = (editor: TiptapEditor) => {
  const href = prompt('Link', editor.getAttributes('link').href ?? 'https://');
  if (href === null) return;
  if (href) editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
  else editor.chain().focus().extendMarkRange('link').unsetLink().run();
};

/** The toolbar buttons in groups: label, content, action. */
const BUTTONS: [string, React.ReactNode, (editor: TiptapEditor) => void][][] = [
  [
    ['Bold', <b key="b">B</b>, (e) => e.chain().focus().toggleBold().run()],
    ['Italic', <i key="i">I</i>, (e) => e.chain().focus().toggleItalic().run()],
    [
      'Link',
      icon('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'),
      editLink,
    ],
  ],
  [
    [
      'Bulleted list',
      icon('M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'),
      (e) => e.chain().focus().toggleBulletList().run(),
    ],
    [
      'Numbered list',
      icon('M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M3.5 15h2.5l-2.5 3h2.5'),
      (e) => e.chain().focus().toggleOrderedList().run(),
    ],
    [
      'Checklist',
      icon('M3.5 6l1.5 1.5L8 4.5M3.5 15l1.5 1.5L8 13.5M11 6h9M11 15h9'),
      (e) => e.chain().focus().toggleTaskList().run(),
    ],
  ],
  [
    [
      'Code block',
      icon(
        'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM10 9.5l-2.5 2.5 2.5 2.5M14 9.5l2.5 2.5-2.5 2.5',
      ),
      (e) => e.chain().focus().toggleCodeBlock().run(),
    ],
    [
      'Insert table',
      icon(
        'M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM3.5 10h17M3.5 15h17M10 10v9.5',
      ),
      (e) => e.chain().focus().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(),
    ],
  ],
];

/** Shown only while the cursor is in a table. */
const TABLE_BUTTONS: (typeof BUTTONS)[number] = [
  ['Add row', '+ Row', (e) => e.chain().focus().addRowAfter().run()],
  ['Add column', '+ Column', (e) => e.chain().focus().addColumnAfter().run()],
  ['Delete row', '− Row', (e) => e.chain().focus().deleteRow().run()],
  ['Delete column', '− Column', (e) => e.chain().focus().deleteColumn().run()],
];

const Toolbar = ({ editor, levels }: { editor: TiptapEditor; levels: Level[] }) => {
  const inTable = useEditorState({ editor, selector: ({ editor }) => editor.isActive('table') });
  return (
    <div role="toolbar" aria-label="Formatting" className="toolbar">
      {levels.map((level) => (
        <button
          key={level}
          type="button"
          aria-label={`Heading ${level}`}
          onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
        >
          H{level}
        </button>
      ))}
      {(inTable ? [...BUTTONS, TABLE_BUTTONS] : BUTTONS).map((group) => [
        <span key={`${group[0]?.[0]}-separator`} className="separator" aria-hidden="true" />,
        ...group.map(([label, content, run]) => (
          <button key={label} type="button" aria-label={label} onClick={() => run(editor)}>
            {content}
          </button>
        )),
      ])}
    </div>
  );
};

/** Saves a pasted image in the project's media folder and returns the URL to show it. */
const upload = async (project: string, image: File) => {
  const res = await fetch(mediaUrl(project), { method: 'POST', headers: { 'Content-Type': image.type }, body: image });
  const { file } = (await res.json()) as { file: string };
  return `${mediaUrl(project)}/${file}`;
};

type Props = { project: string; markdown: string; levels: Level[]; onChange: (markdown: string) => void };

/**
 * WYSIWYG editor for the allowed markdown: no quotes, strikethrough, rules or HTML. Images are pasted. Inline code isn't
 * allowed either, but stays on (without a button) so text written in backticks survives an edit.
 */
const Editor = ({ project, markdown, levels, onChange }: Props) => {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels },
        blockquote: false,
        strike: false,
        underline: false,
        horizontalRule: false,
        link: { openOnClick: false },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit,
      Image,
      Markdown,
    ],
    content: toUrls(markdown, project),
    contentType: 'markdown',
    onUpdate: ({ editor }) => onChange(toPaths(editor.getMarkdown(), project)),
    editorProps: {
      handlePaste: (_view, event) => {
        const image = [...(event.clipboardData?.files ?? [])].find((file) => file.type.startsWith('image/'));
        if (!image) return false;
        upload(project, image).then((src) => editor.chain().focus().setImage({ src }).run());
        return true;
      },
    },
  });

  return (
    <div className="editor">
      <Toolbar editor={editor} levels={levels} />
      <EditorContent editor={editor} className="md" />
    </div>
  );
};

export { Editor };
