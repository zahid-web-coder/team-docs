import { readJson, respond } from '@/lib/api';
import { getDb } from '@/lib/db';
import { deleteDocument, getDocument, saveDocument } from '@/lib/documents';
import { requireUser } from '@/lib/session';

type Context = { params: Promise<{ id: string }> };

export const GET = (_: Request, { params }: Context) => respond(async () => {
  const user = await requireUser();
  return getDocument(await getDb(), user.id, (await params).id);
});
export const PATCH = (request: Request, { params }: Context) => respond(async () => {
  const user = await requireUser();
  return saveDocument(await getDb(), user.id, (await params).id, await readJson(request));
});
export const DELETE = (_: Request, { params }: Context) => respond(async () => {
  const user = await requireUser();
  await deleteDocument(await getDb(), user.id, (await params).id);
});
