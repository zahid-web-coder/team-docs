import { redirect } from 'next/navigation';
import LoginButtons from '@/components/LoginButtons';
import { DEMO_USERS } from '@/lib/schema';
import { getUser } from '@/lib/session';

const HINTS: Record<string, string> = {
  maya: 'Owns a plan shared with the other two',
  arjun: 'Can edit Maya’s plan and owns the meeting notes',
  sofia: 'Can only view Maya’s plan',
};

export default async function LoginPage() {
  if (await getUser()) redirect('/');
  return (
    <main className="login">
      <h1>Team Docs</h1>
      <p>Write, import and share documents. Pick a demo user to sign in; no password needed.</p>
      <LoginButtons users={DEMO_USERS.map((u) => ({ ...u, hint: HINTS[u.id] }))} />
      <p className="small">To see sharing from both sides, sign in as a second user in a private window. All demo accounts are public, so do not write anything private here.</p>
    </main>
  );
}
