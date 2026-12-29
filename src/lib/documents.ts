import type { Database, Sql } from './db';
import { cleanTitle, parseContent } from './content';
import { EMPTY_DOC, type DocContent } from './editor-schema';
import { AppError, badRequest, forbidden, notFound } from './errors';

export type Role = 'owner' | 'editor' | 'viewer';
export type DocumentSummary = { id: string; title: string; role: Role; ownerName: string; updatedAt: string; updatedByName: string; sharedWith: number };
export type FullDocument = Omit<DocumentSummary, 'sharedWith'> & { content: DocContent; revision: number };
export type Share = { userId: string; name: string; email: string; role: 'viewer' | 'editor' };
export type VersionSummary = { id: string; authorName: string; title: string; note: string | null; savedAt: string };

/** Saves by the same person within this window update one version, so history shows sittings, not keystrokes. */
const VERSION_WINDOW = '5 minutes';
const isUuid = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

/** The single place that decides who may do what. Every function below goes through it. */
async function authorize(sql: Sql, userId: string, documentId: string, need: 'read' | 'write' | 'own'): Promise<Role> {
  if (!isUuid(documentId)) throw notFound();
  const { rows } = await sql.query<{ role: Role | null }>(
    `SELECT CASE WHEN d.owner_id = $2 THEN 'owner' ELSE s.role END AS role
       FROM documents d LEFT JOIN shares s ON s.document_id = d.id AND s.user_id = $2
      WHERE d.id = $1`, [documentId, userId]);
  const role = rows[0]?.role;
  // Same answer for "missing" and "not yours", so ids cannot be probed.
  if (!role) throw notFound();
  if (need === 'write' && role === 'viewer') throw forbidden('You have view-only access to this document.');
  if (need === 'own' && role !== 'owner') throw forbidden('Only the owner can do this.');
  return role;
}

export async function listDocuments(db: Database, userId: string): Promise<DocumentSummary[]> {
  const { rows } = await db.query(
    `SELECT d.id, d.title, d.updated_at, o.name AS owner_name, u.name AS updated_by_name,
            CASE WHEN d.owner_id = $1 THEN 'owner' ELSE s.role END AS role,
            (SELECT count(*)::int FROM shares x WHERE x.document_id = d.id) AS shared_with
       FROM documents d
       JOIN users o ON o.id = d.owner_id
       JOIN users u ON u.id = d.updated_by
       LEFT JOIN shares s ON s.document_id = d.id AND s.user_id = $1
      WHERE d.owner_id = $1 OR s.user_id IS NOT NULL
      ORDER BY d.updated_at DESC`, [userId]);
  return rows.map((r) => ({
    id: r.id, title: r.title, role: r.role, ownerName: r.owner_name, updatedByName: r.updated_by_name,
    updatedAt: new Date(r.updated_at).toISOString(), sharedWith: r.shared_with,
  }));
}

export async function createDocument(db: Database, userId: string, input: { title?: unknown; content?: unknown; note?: string } = {}): Promise<string> {
  const title = cleanTitle(input.title ?? '');
  const content = JSON.stringify(parseContent(input.content ?? EMPTY_DOC));
  return db.transaction(async (sql) => {
    const { rows } = await sql.query<{ id: string }>(
      'INSERT INTO documents (owner_id, title, content, updated_by) VALUES ($1, $2, $3::jsonb, $1) RETURNING id', [userId, title, content]);
    await addVersion(sql, rows[0].id, userId, input.note ?? 'Created');
    return rows[0].id;
  });
}

export async function getDocument(db: Database, userId: string, documentId: string): Promise<FullDocument> {
  const role = await authorize(db, userId, documentId, 'read');
  const { rows: [r] } = await db.query(
    `SELECT d.*, o.name AS owner_name, u.name AS updated_by_name FROM documents d
       JOIN users o ON o.id = d.owner_id JOIN users u ON u.id = d.updated_by WHERE d.id = $1`, [documentId]);
  if (!r) throw notFound();
  return {
    id: r.id, title: r.title, role, content: r.content, revision: r.revision, ownerName: r.owner_name,
    updatedByName: r.updated_by_name, updatedAt: new Date(r.updated_at).toISOString(),
  };
}

export type SaveInput = { title?: unknown; content?: unknown; baseRevision?: unknown; overwrite?: unknown };

/**
 * Saves only if the caller edited the latest revision. Otherwise it answers 409 and the person chooses:
 * load the newer text, or overwrite it. Overwritten text stays in version history either way.
 */
export async function saveDocument(db: Database, userId: string, documentId: string, input: SaveInput) {
  const title = input.title === undefined ? null : cleanTitle(input.title);
  const content = input.content === undefined ? null : JSON.stringify(parseContent(input.content));
  if (title === null && content === null) throw badRequest('There is nothing to save.');
  if (!Number.isInteger(input.baseRevision)) throw badRequest('baseRevision is required.');
  return db.transaction(async (sql) => {
    await authorize(sql, userId, documentId, 'write');
    const { rows: [saved] } = await sql.query<{ revision: number; title: string }>(
      `UPDATE documents SET title = COALESCE($3, title), content = COALESCE($4::jsonb, content),
              revision = revision + 1, updated_by = $2, updated_at = now()
        WHERE id = $1 AND (revision = $5 OR $6) RETURNING revision, title`,
      [documentId, userId, title, content, input.baseRevision, input.overwrite === true]);
    if (!saved) {
      const { rows: [current] } = await sql.query<{ name: string; revision: number; title: string; repeated: boolean }>(
        `SELECT u.name, d.revision, d.title,
                d.updated_by = $2 AND d.title = COALESCE($3, d.title) AND d.content = COALESCE($4::jsonb, d.content) AS repeated
           FROM documents d JOIN users u ON u.id = d.updated_by WHERE d.id = $1`, [documentId, userId, title, content]);
      // The same save sent again after its reply was lost on the way. It is already stored, so it is not a conflict.
      if (current?.repeated) return { revision: current.revision, title: current.title };
      throw new AppError(409, `${current?.name ?? 'Someone'} saved a newer version while you were editing.`, 'conflict');
    }
    if (input.overwrite === true) await addVersion(sql, documentId, userId, 'Kept over a newer version');
    else await recordVersion(sql, documentId, userId);
    return saved;
  });
}

export async function deleteDocument(db: Database, userId: string, documentId: string) {
  await authorize(db, userId, documentId, 'own');
  await db.query('DELETE FROM documents WHERE id = $1', [documentId]);
}

// Sharing

export async function listShares(db: Database, userId: string, documentId: string): Promise<Share[]> {
  await authorize(db, userId, documentId, 'own');
  const { rows } = await db.query<Share>(
    `SELECT u.id AS "userId", u.name, u.email, s.role FROM shares s JOIN users u ON u.id = s.user_id
      WHERE s.document_id = $1 ORDER BY s.created_at`, [documentId]);
  return rows;
}

export async function shareDocument(db: Database, userId: string, documentId: string, input: { email?: unknown; role?: unknown }) {
  await authorize(db, userId, documentId, 'own');
  if (input.role !== 'viewer' && input.role !== 'editor') throw badRequest('Choose whether this person can view or edit.');
  if (typeof input.email !== 'string' || !/^\S+@\S+\.\S+$/.test(input.email.trim())) throw badRequest('Enter a valid email address.');
  const { rows: [target] } = await db.query<{ id: string }>('SELECT id FROM users WHERE lower(email) = lower($1)', [input.email.trim()]);
  if (!target) throw new AppError(404, 'No account uses this email. In this demo you can share with the three demo users.', 'unknown_user');
  if (target.id === userId) throw badRequest('You already own this document.');
  await db.query(
    `INSERT INTO shares (document_id, user_id, role) VALUES ($1, $2, $3)
     ON CONFLICT (document_id, user_id) DO UPDATE SET role = EXCLUDED.role`, [documentId, target.id, input.role]);
}

export async function unshareDocument(db: Database, userId: string, documentId: string, targetUserId: unknown) {
  await authorize(db, userId, documentId, 'own');
  await db.query('DELETE FROM shares WHERE document_id = $1 AND user_id = $2', [documentId, targetUserId]);
}

// Version history

async function addVersion(sql: Sql, documentId: string, authorId: string, note: string | null) {
  await sql.query(
    `INSERT INTO versions (document_id, author_id, title, content, note, created_at, updated_at)
     SELECT id, $2, title, content, $3, clock_timestamp(), clock_timestamp() FROM documents WHERE id = $1`, [documentId, authorId, note]);
}

async function recordVersion(sql: Sql, documentId: string, authorId: string) {
  const { rows } = await sql.query(
    `UPDATE versions v SET title = d.title, content = d.content, updated_at = clock_timestamp()
       FROM documents d
      WHERE d.id = $1 AND v.author_id = $2 AND v.note IS NULL AND v.created_at > now() - interval '${VERSION_WINDOW}'
        AND v.id = (SELECT id FROM versions WHERE document_id = $1 ORDER BY updated_at DESC LIMIT 1)
      RETURNING v.id`, [documentId, authorId]);
  if (rows.length === 0) await addVersion(sql, documentId, authorId, null);
}

export async function listVersions(db: Database, userId: string, documentId: string): Promise<VersionSummary[]> {
  await authorize(db, userId, documentId, 'read');
  const { rows } = await db.query(
    `SELECT v.id, v.title, v.note, v.updated_at, u.name FROM versions v JOIN users u ON u.id = v.author_id
      WHERE v.document_id = $1 ORDER BY v.updated_at DESC LIMIT 50`, [documentId]);
  return rows.map((r) => ({ id: r.id, title: r.title, note: r.note, authorName: r.name, savedAt: new Date(r.updated_at).toISOString() }));
}

export async function getVersion(db: Database | Sql, userId: string, documentId: string, versionId: string): Promise<{ title: string; content: DocContent }> {
  await authorize(db, userId, documentId, 'read');
  if (!isUuid(versionId)) throw notFound();
  const { rows } = await db.query<{ title: string; content: DocContent }>(
    'SELECT title, content FROM versions WHERE id = $1 AND document_id = $2', [versionId, documentId]);
  if (!rows[0]) throw notFound();
  return rows[0];
}

/** Restoring adds a new version on top, so a restore can itself be undone. */
export async function restoreVersion(db: Database, userId: string, documentId: string, versionId: string) {
  await db.transaction(async (sql) => {
    await authorize(sql, userId, documentId, 'write');
    const version = await getVersion(sql, userId, documentId, versionId);
    await sql.query(
      `UPDATE documents SET title = $3, content = $4::jsonb, revision = revision + 1, updated_by = $2, updated_at = now() WHERE id = $1`,
      [documentId, userId, version.title, JSON.stringify(version.content)]);
    await addVersion(sql, documentId, userId, 'Restored an earlier version');
  });
}
