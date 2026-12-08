"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect } from "react";

const EMPTY = { type: "doc", content: [{ type: "paragraph" }] };

export function TipTapEditor({
  value,
  onChange,
}: {
  value: unknown;
  onChange: (json: unknown) => void;
}) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: (value as object) || EMPTY,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => onChange(ed.getJSON()),
  });

  useEffect(() => {
    if (!editor || editor.isFocused) return;
    editor.commands.setContent((value as object) || EMPTY, { emitUpdate: false });
  }, [editor, value]);

  if (!editor) return <p className="text-sm text-muted">Editor…</p>;

  return (
    <div className="overflow-hidden rounded-md border border-white/10 bg-ink/50">
      <div className="flex gap-1 border-b border-white/5 p-2">
        <button type="button" className="rounded px-2 py-1 text-xs text-muted hover:bg-white/5" onClick={() => editor.chain().focus().toggleBold().run()}>Fett</button>
        <button type="button" className="rounded px-2 py-1 text-xs text-muted hover:bg-white/5" onClick={() => editor.chain().focus().toggleItalic().run()}>Kursiv</button>
        <button type="button" className="rounded px-2 py-1 text-xs text-muted hover:bg-white/5" onClick={() => editor.chain().focus().toggleBulletList().run()}>Liste</button>
      </div>
      <EditorContent editor={editor} className="prose prose-invert max-w-none px-3 py-2 text-sm" />
    </div>
  );
}
