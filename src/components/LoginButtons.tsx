'use client';
import { useState } from 'react';
import { api, messageOf } from '@/lib/client';

export default function LoginButtons({ users }: { users: { id: string; name: string; email: string; hint: string }[] }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  async function signIn(userId: string) {
    setBusy(userId);
    setError('');
    try {
      await api('/api/login', 'POST', { userId });
      window.location.assign('/');
    } catch (e) {
      setError(messageOf(e));
      setBusy('');
    }
  }
  return (
    <>
      <ul className="people">
        {users.map((u) => (
          <li key={u.id}>
            <button disabled={busy !== ''} onClick={() => signIn(u.id)}>
              <Avatar name={u.name} />
              <span><strong>{busy === u.id ? 'Signing in…' : u.name}</strong><small>{u.hint}</small></span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

export function Avatar({ name }: { name: string }) {
  return <span className="avatar" aria-hidden="true">{name.split(' ').map((w) => w[0]).join('')}</span>;
}
