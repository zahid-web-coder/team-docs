import { respond } from '@/lib/api';
import { getDb } from '@/lib/db';
import { createDocument } from '@/lib/documents';
import { AppError, badRequest } from '@/lib/errors';
import { importFile, MAX_FILE_BYTES } from '@/lib/import-file';
import { requireUser } from '@/lib/session';

export const POST = (request: Request) => respond(async () => {
  const user = await requireUser();
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) throw badRequest('Choose a file to import.');
  if (file.size > MAX_FILE_BYTES) throw new AppError(413, 'This file is over the 2 MB limit.', 'too_large');
  const imported = await importFile(file.name, Buffer.from(await file.arrayBuffer()));
  return { id: await createDocument(await getDb(), user.id, { ...imported, note: `Imported from ${file.name}` }) };
});
