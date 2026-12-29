'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, messageOf } from '@/lib/client';
import type { FullDocument } from '@/lib/documents';
import type { User } from '@/lib/session';
import DocumentEditor from './DocumentEditor';

export default function DocumentLoader({ id, user }: { id: string; user: User }) {
  const [document, setDocument] = useState<FullDocument | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    api<FullDocument>(`/api/docs/${id}`).then((d) => current && setDocument(d), (e) => current && setError(messageOf(e)));
    return () => { current = false; };
  }, [id]);

  if (document) return <DocumentEditor user={user} initial={document} />;
  return (
    <main className="login">
      {error ? (
        <>
          <h1>Document not available</h1>
          <p>{error} You are signed in as {user.name}.</p>
          <Link className="button primary" href="/">Go to your documents</Link>
        </>
      ) : <p role="status">Opening document…</p>}
    </main>
  );
}
