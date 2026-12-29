import type { Sql } from './db';

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id text PRIMARY KEY,
     name text NOT NULL,
     email text NOT NULL UNIQUE
   )`,
  `CREATE TABLE IF NOT EXISTS documents (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     owner_id text NOT NULL REFERENCES users(id),
     title text NOT NULL,
     content jsonb NOT NULL,
     revision integer NOT NULL DEFAULT 1,
     updated_by text NOT NULL REFERENCES users(id),
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS shares (
     document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     user_id text NOT NULL REFERENCES users(id),
     role text NOT NULL CHECK (role IN ('viewer', 'editor')),
     created_at timestamptz NOT NULL DEFAULT now(),
     PRIMARY KEY (document_id, user_id)
   )`,
  `CREATE INDEX IF NOT EXISTS shares_user ON shares(user_id)`,
  `CREATE INDEX IF NOT EXISTS documents_owner ON documents(owner_id)`,
  `CREATE TABLE IF NOT EXISTS versions (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     author_id text NOT NULL REFERENCES users(id),
     title text NOT NULL,
     content jsonb NOT NULL,
     note text,
     created_at timestamptz NOT NULL DEFAULT now(),
     updated_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS versions_document ON versions(document_id, updated_at DESC)`,
];

export const DEMO_USERS = [
  { id: 'maya', name: 'Maya Chen', email: 'maya@example.com' },
  { id: 'arjun', name: 'Arjun Rao', email: 'arjun@example.com' },
  { id: 'sofia', name: 'Sofia Alvarez', email: 'sofia@example.com' },
];

const t = (text: string, ...marks: string[]) => ({ type: 'text', text, ...(marks.length ? { marks: marks.map((type) => ({ type })) } : {}) });
const p = (...content: object[]) => ({ type: 'paragraph', content });
const h = (level: number, text: string) => ({ type: 'heading', attrs: { level }, content: [t(text)] });
const list = (type: 'bulletList' | 'orderedList', ...items: string[]) => ({
  type, ...(type === 'orderedList' ? { attrs: { start: 1 } } : {}),
  content: items.map((item) => ({ type: 'listItem', content: [p(t(item))] })),
});

const SEED_DOCS = [
  {
    owner: 'maya', title: 'Website relaunch plan',
    shares: [['arjun', 'editor'], ['sofia', 'viewer']],
    content: { type: 'doc', content: [
      h(1, 'Website relaunch plan'),
      p(t('Goal: ', 'bold'), t('replace the old marketing site before the spring campaign. '), t('Dates are a draft.', 'italic')),
      h(2, 'Steps'),
      list('orderedList', 'Agree on the page list', 'Write and review the copy', 'Build, test and switch over'),
      h(2, 'Open questions'),
      list('bulletList', 'Who signs off the pricing page?', 'Do we keep the old blog links?'),
    ] },
  },
  {
    owner: 'arjun', title: 'Weekly sync notes',
    shares: [['maya', 'viewer']],
    content: { type: 'doc', content: [
      h(2, 'This week'),
      list('bulletList', 'Page list is agreed', 'Copy review starts on Thursday'),
      p(t('Next sync: ', 'bold'), t('Monday, 10:00')),
    ] },
  },
];

/** Adds demo data once, on an empty database, so deleted demo documents stay deleted. */
export async function seed(sql: Sql) {
  const { rows } = await sql.query<{ n: number }>('SELECT count(*)::int AS n FROM users');
  if (rows[0].n > 0) return;
  for (const u of DEMO_USERS) await sql.query('INSERT INTO users (id, name, email) VALUES ($1, $2, $3)', [u.id, u.name, u.email]);
  for (const doc of SEED_DOCS) {
    const json = JSON.stringify(doc.content);
    const { rows: [created] } = await sql.query<{ id: string }>(
      'INSERT INTO documents (owner_id, title, content, updated_by) VALUES ($1, $2, $3::jsonb, $1) RETURNING id', [doc.owner, doc.title, json]);
    await sql.query('INSERT INTO versions (document_id, author_id, title, content, note) VALUES ($1, $2, $3, $4::jsonb, $5)', [created.id, doc.owner, doc.title, json, 'Created']);
    for (const [user, role] of doc.shares) await sql.query('INSERT INTO shares (document_id, user_id, role) VALUES ($1, $2, $3)', [created.id, user, role]);
  }
}
