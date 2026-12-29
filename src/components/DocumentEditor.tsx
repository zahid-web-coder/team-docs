'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import Placeholder from '@tiptap/extension-placeholder';
import { api, messageOf, RequestError } from '@/lib/client';
import type { FullDocument } from '@/lib/documents';
import { extensions, type DocContent } from '@/lib/editor-schema';
import type { User } from '@/lib/session';
import HistoryPanel, { type Preview } from './HistoryPanel';
import ShareDialog from './ShareDialog';
import Toolbar from './Toolbar';
import { Dialog, UserMenu, When } from './ui';

const SAVE_DELAY = 800;
const RETRY_DELAY = 5000;
const POLL_INTERVAL = 5000;
type Status = 'saved' | 'unsaved' | 'saving' | 'failed' | 'conflict';
const STATUS_TEXT: Record<Status, string> = {
  saved: 'All changes saved', unsaved: 'Unsaved changes', saving: 'Saving…', failed: 'Not saved, retrying…', conflict: 'Not saved',
};

export default function DocumentEditor({ user, initial }: { user: User; initial: FullDocument }) {
  const router = useRouter();
  const canEdit = initial.role !== 'viewer';
  const [title, setTitle] = useState(initial.title);
  const [status, setStatus] = useState<Status>('saved');
  const [problem, setProblem] = useState('');
  const [newer, setNewer] = useState<FullDocument | null>(null);
  const [sharing, setSharing] = useState(false);
  const [history, setHistory] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);

  const revision = useRef(initial.revision);
  const pending = useRef<{ title?: string; content?: DocContent }>({});
  const inFlight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const paused = useRef(false); // true while a conflict waits for the person's decision
  const hasPending = () => Object.keys(pending.current).length > 0;

  const editor = useEditor({
    extensions: [...extensions, Placeholder.configure({ placeholder: 'Start writing…' })],
    content: initial.content,
    editable: canEdit,
    immediatelyRender: false,
    editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Document text', class: 'prose' } },
    onUpdate: ({ editor: e }) => queue({ content: e.getJSON() as DocContent }),
  });

  /** Sends one request at a time, so a slow save can never land after a newer one. Resolves to true once all is saved. */
  const flush = useCallback(async (overwrite = false): Promise<boolean> => {
    clearTimeout(timer.current);
    while (inFlight.current) await inFlight.current;
    if (paused.current) return false;
    if (!hasPending()) return true;
    const changes = pending.current;
    pending.current = {};
    setStatus('saving');
    const attempt = (async () => {
      try {
        const saved = await api<{ revision: number }>(`/api/docs/${initial.id}`, 'PATCH', { ...changes, baseRevision: revision.current, overwrite });
        revision.current = saved.revision;
        setProblem('');
        setStatus(hasPending() ? 'unsaved' : 'saved');
        return true;
      } catch (error) {
        pending.current = { ...changes, ...pending.current };
        const { status: code = 0 } = error as RequestError;
        if (code === 409) {
          paused.current = true;
          setStatus('conflict');
        } else {
          setStatus('failed');
          setProblem(messageOf(error));
          // Trying again only helps with connection and server problems, not with lost access or invalid content.
          if (code === 0 || code >= 500) timer.current = setTimeout(() => flush(), RETRY_DELAY);
          else paused.current = true;
        }
        return false;
      }
    })();
    inFlight.current = attempt;
    const ok = await attempt;
    inFlight.current = null;
    return ok && hasPending() ? flush() : ok;
  }, [initial.id]);

  function queue(change: { title?: string; content?: DocContent }) {
    pending.current = { ...pending.current, ...change };
    if (paused.current) return;
    setStatus('unsaved');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush(), SAVE_DELAY);
  }

  const show = useCallback((document: FullDocument) => {
    clearTimeout(timer.current);
    pending.current = {};
    paused.current = false;
    revision.current = document.revision;
    setTitle(document.title);
    editor?.commands.setContent(document.content, false);
    setNewer(null);
    setProblem('');
    setStatus('saved');
  }, [editor]);

  // Save when leaving through the app, and warn when closing the tab with unsaved text.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (hasPending() || inFlight.current) event.preventDefault(); };
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 's') { event.preventDefault(); flush(); }
    };
    window.addEventListener('beforeunload', warn);
    window.addEventListener('keydown', shortcut);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('keydown', shortcut);
      flush();
    };
  }, [flush]);

  // Notice other people's saves. A document nobody is typing in updates itself; otherwise the person is asked.
  useEffect(() => {
    const poll = setInterval(async () => {
      if (document.hidden || paused.current) return;
      try {
        const latest = await api<FullDocument>(`/api/docs/${initial.id}`);
        if (latest.role !== initial.role) {
          if (await flush()) window.location.reload();
          return;
        }
        if (latest.revision <= revision.current || hasPending() || inFlight.current) return;
        if (canEdit && editor?.isFocused) setNewer(latest);
        else show(latest);
      } catch (error) {
        const { status: code } = error as RequestError;
        if (code === 404 || code === 401) {
          paused.current = true;
          editor?.setEditable(false);
          setProblem(code === 401 ? 'You are signed out. Sign in again to keep editing.' : 'This document was deleted, or you no longer have access to it.');
        }
      }
    }, POLL_INTERVAL);
    return () => clearInterval(poll);
  }, [canEdit, editor, flush, initial.id, initial.role, show]);

  async function loadLatest() {
    try { show(await api<FullDocument>(`/api/docs/${initial.id}`)); } catch (error) { setProblem(messageOf(error)); }
  }
  async function keepMine() {
    paused.current = false;
    // Send the whole document, so the result is exactly what is on this screen.
    pending.current = { title, content: editor!.getJSON() as DocContent };
    await flush(true);
  }
  async function restore(versionId: string) {
    if (!(await flush())) return;
    try {
      show(await api<FullDocument>(`/api/docs/${initial.id}/versions/${versionId}`, 'POST'));
      setPreview(null);
      setHistory(false);
    } catch (error) {
      setProblem(messageOf(error));
    }
  }
  async function toggleHistory() {
    if (history) { setHistory(false); setPreview(null); return; }
    await flush();
    setHistory(true);
  }

  return (
    <div className="editor-page">
      <header className="topbar">
        <button className="button quiet back" onClick={async () => { if (await flush() || paused.current) router.push('/'); }}>← Documents</button>
        <input className="title" aria-label="Document title" value={title} readOnly={!canEdit} maxLength={200} placeholder="Untitled document"
          onChange={(e) => { setTitle(e.target.value); queue({ title: e.target.value }); }}
          onBlur={() => { if (canEdit && !title.trim()) setTitle('Untitled document'); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor?.commands.focus('start'); } }} />
        <span className={`status ${status}`} role="status">{canEdit ? STATUS_TEXT[status] : 'View only'}</span>
        <button className="button" aria-pressed={history} onClick={toggleHistory}>History</button>
        {initial.role === 'owner'
          ? <button className="button primary" onClick={() => setSharing(true)}>Share</button>
          : <span className="tag shared">Owned by {initial.ownerName}</span>}
        <UserMenu user={user} beforeLeave={async () => (await flush()) || paused.current} />
      </header>
      {canEdit && editor && !preview && <Toolbar editor={editor} />}
      {problem && <p className="banner bad" role="alert">{problem}</p>}
      {newer && !preview && status !== 'conflict' && (
        <p className="banner" role="status">{newer.updatedByName} changed this document. <button className="button" onClick={loadLatest}>Show the latest</button></p>
      )}
      {preview && (
        <p className="banner">
          <span>You are looking at the version from <When iso={preview.version.savedAt} /> by {preview.version.authorName}.</span>
          {canEdit && <button className="button primary" onClick={() => restore(preview.version.id)}>Restore this version</button>}
          <button className="button" onClick={() => setPreview(null)}>Back to current</button>
        </p>
      )}
      <div className="workspace">
        <main className="paper-scroll">
          <article className="paper" hidden={preview !== null} onClick={(e) => { if (e.target === e.currentTarget) editor?.commands.focus('end'); }}>
            {editor ? <EditorContent editor={editor} /> : <p className="small">Loading…</p>}
          </article>
          {preview && <article className="paper"><h1 className="preview-title">{preview.title}</h1><ReadOnly key={preview.version.id} content={preview.content} /></article>}
        </main>
        {history && <HistoryPanel documentId={initial.id} selected={preview?.version.id} onPreview={setPreview} onClose={toggleHistory} />}
      </div>
      {sharing && <ShareDialog documentId={initial.id} ownerId={user.id} onClose={() => setSharing(false)} />}
      {status === 'conflict' && (
        <Dialog title="Someone else saved first" onClose={() => {}}>
          <p>This document changed while you were editing, so your latest edits are not saved yet. Which text should be the current one?</p>
          <p className="small">If you keep yours, the other text stays in the version history. If you load the newer one, your unsaved edits are lost.</p>
          <footer><button className="button" onClick={loadLatest}>Load the newer text</button><button className="button primary" onClick={keepMine}>Keep my text</button></footer>
        </Dialog>
      )}
    </div>
  );
}

function ReadOnly({ content }: { content: DocContent }) {
  const editor = useEditor({ extensions, content, editable: false, immediatelyRender: false, editorProps: { attributes: { class: 'prose' } } });
  return <EditorContent editor={editor} />;
}
