import { respond } from '@/lib/api';
import { signOut } from '@/lib/session';

export const POST = () => respond(signOut);
