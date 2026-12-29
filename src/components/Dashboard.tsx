'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, messageOf } from '@/lib/client';
import type { DocumentSummary } from '@/lib/documents';
import type { User } from '@/lib/session';
import { Dialog, UserMenu, When } from './ui';

export default function Dashboard({ user }: { user: User }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<'' | 'create' | 'import' | 'delete'>('');
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState<DocumentSummary | null>(null);
  const [documents, setDocuments] = useState<DocumentSummary[] | null>(null);
  const load = useCallback(async () => {
    try { setDocuments((await api<{ documents: DocumentSummary[] }>('/api/docs')).documents); } catch (e) { setError(messageOf(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(kind: 'create' | 'import' | 'delete', work: () => Promise<void>) {
    setBusy(kind);
    setError('');
    try { await work(); } catch (e) { setError(messageOf(e)); setBusy(''); }
  }
  function open(id: string) {
    const url = `/docs/${id}`;
    router.push(url);
    // On a bad connection the in-app navigation can stall; a normal page load gets the person there.
    setTimeout(() => { if (window.location.pathname === '/') window.location.assign(url); }, 5000);
  }
  const create = () => run('create', async () => {
    open((await api<{ id: string }>('/api/docs', 'POST')).id);
  });
  const importFile = (file: File) => run('import', async () => {
    if (!/\.(txt|md|docx)$/i.test(file.name)) throw new Error('Only .txt, .md and .docx files can be imported.');
    if (file.size > 2 * 1024 * 1024) throw new Error('This file is over the 2 MB limit.');
    const form = new FormData();
    form.set('file', file);
    open((await api<{ id: string }>('/api/import', 'POST', form)).id);
  });
  const remove = (doc: DocumentSummary) => run('delete', async () => {
    setToDelete(null);
    await api(`/api/docs/${doc.id}`, 'DELETE');
    await load();
    setBusy('');
  });

  return (
    <>
      <header className="topbar"><span className="brand">Team Docs</span><UserMenu user={user} /></header>
      <main className="dashboard">
        <section className="actions">
          <button className="button primary" onClick={create} disabled={busy !== ''}>{busy === 'create' ? 'Creating…' : 'New document'}</button>
          <button className="button" onClick={() => fileInput.current?.click()} disabled={busy !== ''}>{busy === 'import' ? 'Importing…' : 'Import a file'}</button>
          <input ref={fileInput} type="file" accept=".txt,.md,.docx" hidden aria-label="File to import"
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) importFile(file); }} />
          <span className="small">Imports .txt, .md and .docx up to 2 MB as a new document. Images and tables are left out.</span>
        </section>
        {error && <p className="error" role="alert">{error}</p>}
        {documents ? (
          <>
            <List title="Your documents" empty="You have no documents yet. Create one, or import a file." documents={documents.filter((d) => d.role === 'owner')} onDelete={setToDelete} />
            <List title="Shared with you" empty="Nobody has shared a document with you yet." documents={documents.filter((d) => d.role !== 'owner')} />
          </>
        ) : !error && <p role="status" className="small">Loading your documents…</p>}
      </main>
      {toDelete && (
        <Dialog title="Delete document?" onClose={() => setToDelete(null)}>
          <p>“{toDelete.title}” and its history will be deleted for everyone{toDelete.sharedWith > 0 && `, including ${toDelete.sharedWith} ${toDelete.sharedWith === 1 ? 'person' : 'people'} you shared it with`}. This cannot be undone.</p>
          <footer><button className="button" onClick={() => setToDelete(null)}>Keep it</button><button className="button danger" onClick={() => remove(toDelete)}>Delete document</button></footer>
        </Dialog>
      )}
    </>
  );
}

function List({ title, empty, documents, onDelete }: { title: string; empty: string; documents: DocumentSummary[]; onDelete?: (doc: DocumentSummary) => void }) {
  return (
    <section>
      <h2>{title}</h2>
      {documents.length === 0 ? <p className="empty">{empty}</p> : (
        <ul className="documents">
          {documents.map((d) => (
            <li key={d.id}>
              <Link href={`/docs/${d.id}`} prefetch={false}>
                <strong>{d.title}</strong>
                <span className="small">Edited by {d.updatedByName}, <When iso={d.updatedAt} /></span>
              </Link>
              {d.role === 'owner'
                ? <span className="tag">{d.sharedWith === 0 ? 'Private' : `Shared with ${d.sharedWith}`}</span>
                : <span className="tag shared">{d.ownerName} · {d.role === 'editor' ? 'Can edit' : 'View only'}</span>}
              {onDelete && <button className="button quiet" onClick={() => onDelete(d)} aria-label={`Delete ${d.title}`}>Delete</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
