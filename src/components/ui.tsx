'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '@/lib/client';
import type { User } from '@/lib/session';
import { Avatar } from './LoginButtons';

/** Native <dialog>: focus trapping, Escape and the backdrop come from the browser. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-body">
        <header><h2>{title}</h2><button className="button quiet" onClick={onClose} aria-label="Close">✕</button></header>
        {children}
      </div>
    </dialog>
  );
}

/** Formatted in the browser only, because the server does not know the reader's time zone. */
export function When({ iso }: { iso: string }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const date = new Date(iso);
    const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const sameDay = date.toDateString() === new Date().toDateString();
    setText(sameDay ? `today, ${time}` : `${date.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${time}`);
  }, [iso]);
  return <time dateTime={iso}>{text}</time>;
}

export function UserMenu({ user, beforeLeave }: { user: User; beforeLeave?: () => Promise<boolean> }) {
  async function switchUser() {
    if (beforeLeave && !(await beforeLeave())) return;
    await api('/api/logout', 'POST').catch(() => {});
    window.location.assign('/login');
  }
  return (
    <div className="user-menu">
      <Avatar name={user.name} />
      <span className="user-name">{user.name}</span>
      <button className="button quiet" onClick={switchUser}>Switch user</button>
    </div>
  );
}
