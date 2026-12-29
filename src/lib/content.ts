import { getSchema } from '@tiptap/core';
import { extensions, type DocContent } from './editor-schema';
import { AppError, badRequest } from './errors';

export const MAX_CONTENT_BYTES = 1_000_000;
export const MAX_TITLE_LENGTH = 200;
const schema = getSchema(extensions);

/** Rejects anything the editor itself could not have produced, instead of storing it and failing on open. */
export function parseContent(input: unknown): DocContent {
  if (Buffer.byteLength(JSON.stringify(input) ?? '') > MAX_CONTENT_BYTES) {
    throw new AppError(413, 'This document is too large to save (limit 1 MB of text).', 'too_large');
  }
  try {
    const node = schema.nodeFromJSON(input);
    if (node.type.name !== 'doc') throw new Error('not a document');
    node.check();
    return node.toJSON() as DocContent;
  } catch {
    throw badRequest('The document content is not in a supported format.');
  }
}

export function cleanTitle(input: unknown): string {
  if (typeof input !== 'string') throw badRequest('The title must be text.');
  return input.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH) || 'Untitled document';
}
