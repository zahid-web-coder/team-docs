import { beforeEach, describe, expect, it } from 'vitest';
import { openEmbedded, prepare, type Database } from '@/lib/db';
import * as docs from '@/lib/documents';

const text = (value: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: value }] }] });
const status = (promise: Promise<unknown>) => promise.then(() => 200, (error) => error.status);

let db: Database;
let id: string;
beforeEach(async () => {
  db = await prepare(await openEmbedded());
  id = await docs.createDocument(db, 'maya', { title: 'Plan', content: text('first') });
});

describe('access rules', () => {
  it('hides a document from people it is not shared with', async () => {
    expect(await status(docs.getDocument(db, 'arjun', id))).toBe(404);
    expect(await status(docs.saveDocument(db, 'arjun', id, { title: 'x', baseRevision: 1 }))).toBe(404);
    expect(await status(docs.listVersions(db, 'arjun', id))).toBe(404);
    expect((await docs.listDocuments(db, 'arjun')).some((d) => d.id === id)).toBe(false);
  });

  it('lets a viewer read but not write, restore, share or delete', async () => {
    await docs.shareDocument(db, 'maya', id, { email: 'Arjun@Example.com', role: 'viewer' });
    expect((await docs.getDocument(db, 'arjun', id)).role).toBe('viewer');
    const [version] = await docs.listVersions(db, 'arjun', id);
    expect(await status(docs.saveDocument(db, 'arjun', id, { content: text('x'), baseRevision: 1 }))).toBe(403);
    expect(await status(docs.restoreVersion(db, 'arjun', id, version.id))).toBe(403);
    expect(await status(docs.shareDocument(db, 'arjun', id, { email: 'sofia@example.com', role: 'viewer' }))).toBe(403);
    expect(await status(docs.deleteDocument(db, 'arjun', id))).toBe(403);
  });

  it('lets an editor write but not share or delete, and removing access takes effect at once', async () => {
    await docs.shareDocument(db, 'maya', id, { email: 'arjun@example.com', role: 'viewer' });
    await docs.shareDocument(db, 'maya', id, { email: 'arjun@example.com', role: 'editor' });
    expect(await docs.listShares(db, 'maya', id)).toHaveLength(1);
    expect((await docs.saveDocument(db, 'arjun', id, { content: text('second'), baseRevision: 1 })).revision).toBe(2);
    expect(await status(docs.shareDocument(db, 'arjun', id, { email: 'sofia@example.com', role: 'viewer' }))).toBe(403);
    expect(await status(docs.deleteDocument(db, 'arjun', id))).toBe(403);
    await docs.unshareDocument(db, 'maya', id, 'arjun');
    expect(await status(docs.saveDocument(db, 'arjun', id, { content: text('third'), baseRevision: 2 }))).toBe(404);
  });

  it('separates owned documents from shared ones', async () => {
    await docs.shareDocument(db, 'maya', id, { email: 'sofia@example.com', role: 'editor' });
    expect((await docs.listDocuments(db, 'maya')).find((d) => d.id === id)).toMatchObject({ role: 'owner', sharedWith: 1 });
    expect((await docs.listDocuments(db, 'sofia')).find((d) => d.id === id)).toMatchObject({ role: 'editor', ownerName: 'Maya Chen' });
  });

  it('rejects bad share requests with a clear reason', async () => {
    expect(await status(docs.shareDocument(db, 'maya', id, { email: 'maya@example.com', role: 'editor' }))).toBe(400);
    expect(await status(docs.shareDocument(db, 'maya', id, { email: 'nobody@example.com', role: 'editor' }))).toBe(404);
    expect(await status(docs.shareDocument(db, 'maya', id, { email: 'sofia@example.com', role: 'owner' }))).toBe(400);
  });
});

describe('saving', () => {
  it('keeps formatting after saving and reopening', async () => {
    await docs.saveDocument(db, 'maya', id, { content: text('bold text'), title: '  New   name ', baseRevision: 1 });
    expect(await docs.getDocument(db, 'maya', id)).toMatchObject({ title: 'New name', revision: 2, content: text('bold text') });
  });

  it('refuses a save based on an old revision, and keeps both texts if the person overwrites', async () => {
    await docs.shareDocument(db, 'maya', id, { email: 'arjun@example.com', role: 'editor' });
    await docs.saveDocument(db, 'arjun', id, { content: text('from Arjun'), baseRevision: 1 });
    // The same save sent again, because its reply was lost, is not a conflict.
    expect((await docs.saveDocument(db, 'arjun', id, { content: text('from Arjun'), baseRevision: 1 })).revision).toBe(2);
    expect(await status(docs.saveDocument(db, 'maya', id, { content: text('from Maya'), baseRevision: 1 }))).toBe(409);
    expect((await docs.getDocument(db, 'maya', id)).content).toEqual(text('from Arjun'));

    await docs.saveDocument(db, 'maya', id, { content: text('from Maya'), baseRevision: 1, overwrite: true });
    const versions = await docs.listVersions(db, 'maya', id);
    const contents = await Promise.all(versions.map(async (v) => (await docs.getVersion(db, 'maya', id, v.id)).content));
    expect(contents).toEqual([text('from Maya'), text('from Arjun'), text('first')]);
  });

  it('rejects content the editor could not have made', async () => {
    const script = { type: 'doc', content: [{ type: 'script', content: [{ type: 'text', text: 'alert(1)' }] }] };
    expect(await status(docs.saveDocument(db, 'maya', id, { content: script, baseRevision: 1 }))).toBe(400);
    expect(await status(docs.saveDocument(db, 'maya', id, { content: 'hello', baseRevision: 1 }))).toBe(400);
    expect(await status(docs.saveDocument(db, 'maya', id, { content: text('x'.repeat(1_000_001)), baseRevision: 1 }))).toBe(413);
  });
});

describe('version history', () => {
  it('groups quick saves by one person and can restore an earlier version', async () => {
    await docs.saveDocument(db, 'maya', id, { content: text('draft'), baseRevision: 1 });
    await docs.saveDocument(db, 'maya', id, { content: text('draft two'), baseRevision: 2 });
    const versions = await docs.listVersions(db, 'maya', id);
    expect(versions).toHaveLength(2);

    await docs.restoreVersion(db, 'maya', id, versions[1].id);
    expect(await docs.getDocument(db, 'maya', id)).toMatchObject({ content: text('first'), revision: 4 });
    expect((await docs.listVersions(db, 'maya', id))[0].note).toBe('Restored an earlier version');
  });

  it('does not open a version through another document', async () => {
    const other = await docs.createDocument(db, 'maya', { title: 'Other' });
    const [version] = await docs.listVersions(db, 'maya', id);
    expect(await status(docs.getVersion(db, 'maya', other, version.id))).toBe(404);
  });
});
