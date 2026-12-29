import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { importFile } from '@/lib/import-file';
import { openSession, sealSession } from '@/lib/session';

const status = (promise: Promise<unknown>) => promise.then(() => 200, (error) => error.status);
const types = (doc: any) => doc.content.map((n: any) => n.type);

describe('file import', () => {
  it('turns Markdown into headings, lists and marks, and drops scripts', async () => {
    const md = '# Title\n\nSome **bold** and *italic*.\n\n- one\n- two\n\n1. first\n\n<script>alert(1)</script>\n';
    const { title, content } = await importFile('My notes.md', Buffer.from(md));
    expect(title).toBe('My notes');
    expect(types(content).slice(0, 4)).toEqual(['heading', 'paragraph', 'bulletList', 'orderedList']);
    const marks = content.content![1].content.flatMap((n: any) => n.marks ?? []).map((m: any) => m.type);
    expect(marks).toEqual(['bold', 'italic']);
    expect(JSON.stringify(content)).not.toContain('script');
  });

  it('keeps line breaks and literal symbols in plain text', async () => {
    const { content } = await importFile('a.txt', Buffer.from('<b>not bold</b>\r\n\r\nlast\n'));
    expect(content.content).toEqual([
      { type: 'paragraph', content: [{ type: 'text', text: '<b>not bold</b>' }] },
      { type: 'paragraph' },
      { type: 'paragraph', content: [{ type: 'text', text: 'last' }] },
    ]);
  });

  it('reads headings, lists and underline from a Word file', async () => {
    const { content } = await importFile('sample.docx', readFileSync('samples/sample.docx'));
    const json = JSON.stringify(content);
    expect(types(content)).toContain('heading');
    expect(types(content)).toContain('bulletList');
    for (const mark of ['bold', 'italic', 'underline']) expect(json).toContain(`"type":"${mark}"`);
  });

  it('explains files it cannot use', async () => {
    expect(await status(importFile('a.pdf', Buffer.from('x')))).toBe(415);
    expect(await status(importFile('a.txt', Buffer.alloc(0)))).toBe(400);
    expect(await status(importFile('a.docx', Buffer.from('not a zip')))).toBe(400);
    expect(await status(importFile('a.txt', Buffer.from([0xff, 0xfe, 0x00])))).toBe(400);
    expect(await status(importFile('a.txt', Buffer.alloc(2 * 1024 * 1024 + 1, 'a')))).toBe(413);
  });
});

describe('session cookie', () => {
  it('accepts its own signature and rejects a changed user', () => {
    const cookie = sealSession('maya');
    expect(openSession(cookie)).toBe('maya');
    expect(openSession(cookie.replace('maya', 'arjun'))).toBeNull();
    expect(openSession('maya')).toBeNull();
  });
});
