import { respond } from '@/lib/api';
import { getDb } from '@/lib/db';
import { createDocument, listDocuments } from '@/lib/documents';
import { requireUser } from '@/lib/session';

export const GET = () => respond(async () => {
  const user = await requireUser();
  return { documents: await listDocuments(await getDb(), user.id) };
});
export const POST = () => respond(async () => {
  const user = await requireUser();
  return { id: await createDocument(await getDb(), user.id) };
});
