import { generateJSON } from '@tiptap/html';
import { marked } from 'marked';
import { extensions, EMPTY_DOC, type DocContent } from './editor-schema';
import { cleanTitle, parseContent } from './content';
import { AppError, badRequest } from './errors';

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const SUPPORTED = ['.txt', '.md', '.docx'];

function decodeText(bytes: Buffer): string {
  if (bytes.includes(0)) throw badRequest('This file does not look like text. Save it as UTF-8 text and try again.');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw badRequest('This file is not UTF-8 text. Save it as UTF-8 and try again.');
  }
}

/** Anything the editor has no node for (images, tables, scripts) is dropped here; its text is kept where possible. */
function fromHtml(html: string): DocContent {
  if (!html.trim()) return EMPTY_DOC;
  return parseContent(generateJSON(html, extensions));
}

function fromPlainText(text: string): DocContent {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
  return parseContent({ type: 'doc', content: lines.map((line) => ({ type: 'paragraph', ...(line ? { content: [{ type: 'text', text: line }] } : {}) })) });
}

export async function importFile(name: string, bytes: Buffer): Promise<{ title: string; content: DocContent }> {
  const extension = name.slice(name.lastIndexOf('.')).toLowerCase();
  if (!SUPPORTED.includes(extension)) throw new AppError(415, `Only ${SUPPORTED.join(', ')} files can be imported.`, 'unsupported_file');
  if (bytes.length === 0) throw badRequest('This file is empty.');
  if (bytes.length > MAX_FILE_BYTES) throw new AppError(413, 'This file is over the 2 MB limit.', 'too_large');

  const title = cleanTitle(name.slice(0, name.length - extension.length));
  if (extension === '.txt') return { title, content: fromPlainText(decodeText(bytes)) };
  if (extension === '.md') return { title, content: fromHtml(await marked.parse(decodeText(bytes))) };
  const mammoth = (await import('mammoth')).default;
  let html: string;
  try {
    html = (await mammoth.convertToHtml({ buffer: bytes }, { styleMap: ['u => u'] })).value;
  } catch {
    throw badRequest('This .docx file could not be read. It may be damaged or password protected.');
  }
  return { title, content: fromHtml(html) };
}
