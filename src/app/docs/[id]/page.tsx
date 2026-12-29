import { redirect } from 'next/navigation';
import DocumentLoader from '@/components/DocumentLoader';
import { getUser } from '@/lib/session';

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) redirect('/login');
  const { id } = await params;
  return <DocumentLoader key={id} id={id} user={user} />;
}
