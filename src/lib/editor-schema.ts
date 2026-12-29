import type { Extensions } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';

/** One definition of what a document may contain, used by the browser editor, the file importer and server validation. */
export const extensions: Extensions = [StarterKit.configure({ heading: { levels: [1, 2, 3] } }), Underline];

export type DocContent = { type: 'doc'; content?: any[] };
export const EMPTY_DOC: DocContent = { type: 'doc', content: [{ type: 'paragraph' }] };
