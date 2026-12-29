import { redirect } from 'next/navigation';
import Dashboard from '@/components/Dashboard';
import { getUser } from '@/lib/session';

// Pages only check who is signed in; the browser loads documents through the API. Querying the embedded
// database while rendering makes React's development build copy the whole database into its debug data.
export default async function HomePage() {
  const user = await getUser();
  if (!user) redirect('/login');
  return <Dashboard user={user} />;
}
