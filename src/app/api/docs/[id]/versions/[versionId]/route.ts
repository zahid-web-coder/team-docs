import { respond } from '@/lib/api';
import { getDb } from '@/lib/db';
import { getDocument, getVersion, restoreVersion } from '@/lib/documents';
import { requireUser } from '@/lib/session';

type Context = { params: Promise<{ id: string; versionId: string }> };

export const GET = (_: Request, { params }: Context) => respond(async () => {
  const user = await requireUser();
  const { id, versionId } = await params;
  return getVersion(await getDb(), user.id, id, versionId);
});
/** POST restores this version and returns the document as it now is. */
export const POST = (_: Request, { params }: Context) => respond(async () => {
  const user = await requireUser();
  const { id, versionId } = await params;
  const db = await getDb();
  await restoreVersion(db, user.id, id, versionId);
  return getDocument(db, user.id, id);
});
