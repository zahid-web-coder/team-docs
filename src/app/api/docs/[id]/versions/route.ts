import { respond } from '@/lib/api';
import { getDb } from '@/lib/db';
import { listVersions } from '@/lib/documents';
import { requireUser } from '@/lib/session';

export const GET = (_: Request, { params }: { params: Promise<{ id: string }> }) => respond(async () => {
  const user = await requireUser();
  return { versions: await listVersions(await getDb(), user.id, (await params).id) };
});
