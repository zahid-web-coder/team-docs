import { readJson, respond } from '@/lib/api';
import { getDb } from '@/lib/db';
import { listShares, shareDocument, unshareDocument } from '@/lib/documents';
import { requireUser } from '@/lib/session';

type Context = { params: Promise<{ id: string }> };

export const GET = (_: Request, { params }: Context) => respond(async () => {
  const user = await requireUser();
  return { shares: await listShares(await getDb(), user.id, (await params).id) };
});
export const POST = (request: Request, { params }: Context) => respond(async () => {
  const user = await requireUser();
  const { id } = await params;
  const db = await getDb();
  await shareDocument(db, user.id, id, await readJson(request));
  return { shares: await listShares(db, user.id, id) };
});
export const DELETE = (request: Request, { params }: Context) => respond(async () => {
  const user = await requireUser();
  const { id } = await params;
  const db = await getDb();
  await unshareDocument(db, user.id, id, (await readJson(request)).userId);
  return { shares: await listShares(db, user.id, id) };
});
