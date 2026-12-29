'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { api, messageOf } from '@/lib/client';
import type { Share } from '@/lib/documents';
import { DEMO_USERS } from '@/lib/schema';
import { Avatar } from './LoginButtons';
import { Dialog } from './ui';

export default function ShareDialog({ documentId, ownerId, onClose }: { documentId: string; ownerId: string; onClose: () => void }) {
  const url = `/api/docs/${documentId}/shares`;
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Share['role']>('editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(method: string, body?: object) {
    setBusy(true);
    setError('');
    try {
      setShares((await api<{ shares: Share[] }>(url, method, body)).shares);
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { send('GET'); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await send('POST', { email, role })) setEmail('');
  }
  const suggestions = DEMO_USERS.filter((u) => u.id !== ownerId && !shares?.some((s) => s.userId === u.id));

  return (
    <Dialog title="Share document" onClose={onClose}>
      <form className="share-form" onSubmit={add}>
        <input type="email" required placeholder="Email address" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select aria-label="Access" value={role} onChange={(e) => setRole(e.target.value as Share['role'])}>
          <option value="editor">Can edit</option><option value="viewer">Can view</option>
        </select>
        <button className="button primary" disabled={busy}>Share</button>
      </form>
      {suggestions.length > 0 && shares && (
        <p className="small">Demo users: {suggestions.map((u) => <button key={u.id} type="button" className="link" onClick={() => setEmail(u.email)}>{u.email}</button>)}</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <h3>People with access</h3>
      {!shares ? <p className="small">{error ? '' : 'Loading…'}</p> : shares.length === 0 ? <p className="empty">Only you can open this document.</p> : (
        <ul className="shares">
          {shares.map((s) => (
            <li key={s.userId}>
              <Avatar name={s.name} />
              <span><strong>{s.name}</strong><small>{s.email}</small></span>
              <select aria-label={`Access for ${s.name}`} disabled={busy} value={s.role} onChange={(e) => send('POST', { email: s.email, role: e.target.value })}>
                <option value="editor">Can edit</option><option value="viewer">Can view</option>
              </select>
              <button className="button quiet" disabled={busy} onClick={() => send('DELETE', { userId: s.userId })} aria-label={`Remove ${s.name}`}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
