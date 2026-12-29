'use client';
import { useEffect, useState } from 'react';
import { api, messageOf } from '@/lib/client';
import type { VersionSummary } from '@/lib/documents';
import type { DocContent } from '@/lib/editor-schema';
import { When } from './ui';

export type Preview = { version: VersionSummary; title: string; content: DocContent };

export default function HistoryPanel({ documentId, selected, onPreview, onClose }: {
  documentId: string; selected?: string; onPreview: (preview: Preview | null) => void; onClose: () => void;
}) {
  const [versions, setVersions] = useState<VersionSummary[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<{ versions: VersionSummary[] }>(`/api/docs/${documentId}/versions`).then((d) => setVersions(d.versions), (e) => setError(messageOf(e)));
  }, [documentId]);

  async function open(version: VersionSummary, index: number) {
    if (index === 0) return onPreview(null);
    setError('');
    try {
      const data = await api<{ title: string; content: DocContent }>(`/api/docs/${documentId}/versions/${version.id}`);
      onPreview({ version, ...data });
    } catch (e) {
      setError(messageOf(e));
    }
  }
  return (
    <aside className="history" aria-label="Version history">
      <header><h2>Version history</h2><button className="button quiet" onClick={onClose} aria-label="Close history">✕</button></header>
      {error && <p className="error" role="alert">{error}</p>}
      {!versions && !error && <p className="small">Loading…</p>}
      <ol>
        {versions?.map((v, index) => (
          <li key={v.id}>
            <button aria-pressed={selected ? selected === v.id : index === 0} onClick={() => open(v, index)}>
              <strong><When iso={v.savedAt} /></strong>
              <span>{v.authorName}{index === 0 && ' · Current version'}</span>
              {v.note && <small>{v.note}</small>}
            </button>
          </li>
        ))}
      </ol>
      <p className="small">Edits by one person within 5 minutes are kept as one version.</p>
    </aside>
  );
}
