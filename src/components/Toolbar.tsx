'use client';
import { useEditorState, type Editor } from '@tiptap/react';

export default function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'),
      bullets: e.isActive('bulletList'), numbers: e.isActive('orderedList'), quote: e.isActive('blockquote'),
      level: [1, 2, 3].find((level) => e.isActive('heading', { level })) ?? 0,
      undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();
  const button = (label: string, face: string, className: string, active: boolean, onClick: () => void) => (
    <button key={label} type="button" title={label} aria-label={label} aria-pressed={active} className={className}
      onMouseDown={(e) => e.preventDefault()} onClick={onClick}>{face}</button>
  );
  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <select aria-label="Text style" value={state.level} onChange={(e) => {
        const level = Number(e.target.value);
        if (level === 0) run().setParagraph().run();
        else run().setHeading({ level: level as 1 | 2 | 3 }).run();
      }}>
        <option value={0}>Normal text</option><option value={1}>Heading 1</option><option value={2}>Heading 2</option><option value={3}>Heading 3</option>
      </select>
      <span className="group">
        {button('Bold (Ctrl+B)', 'B', 'b', state.bold, () => run().toggleBold().run())}
        {button('Italic (Ctrl+I)', 'I', 'i', state.italic, () => run().toggleItalic().run())}
        {button('Underline (Ctrl+U)', 'U', 'u', state.underline, () => run().toggleUnderline().run())}
        {button('Strikethrough', 'S', 's', state.strike, () => run().toggleStrike().run())}
      </span>
      <span className="group">
        {button('Bulleted list', '• List', '', state.bullets, () => run().toggleBulletList().run())}
        {button('Numbered list', '1. List', '', state.numbers, () => run().toggleOrderedList().run())}
        {button('Quote', '❝', '', state.quote, () => run().toggleBlockquote().run())}
      </span>
      <span className="group">
        <button type="button" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!state.undo} onClick={() => run().undo().run()}>↶</button>
        <button type="button" title="Redo" aria-label="Redo" disabled={!state.redo} onClick={() => run().redo().run()}>↷</button>
      </span>
    </div>
  );
}
