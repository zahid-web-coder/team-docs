import { readJson, respond } from '@/lib/api';
import { badRequest } from '@/lib/errors';
import { DEMO_USERS } from '@/lib/schema';
import { signIn } from '@/lib/session';

export const POST = (request: Request) => respond(async () => {
  const { userId } = await readJson(request);
  const user = DEMO_USERS.find((u) => u.id === userId);
  if (!user) throw badRequest('Unknown demo user.');
  await signIn(user.id);
});
