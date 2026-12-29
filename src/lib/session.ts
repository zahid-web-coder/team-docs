import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { AppError } from './errors';
import { DEMO_USERS } from './schema';

const COOKIE = 'session';
export type User = { id: string; name: string; email: string };

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (!value && process.env.VERCEL) throw new Error('SESSION_SECRET must be set when deployed.');
  return value || 'local-development-only';
}
const sign = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url');

export function sealSession(userId: string): string {
  return `${userId}.${sign(userId)}`;
}
export function openSession(cookie: string | undefined): string | null {
  const dot = cookie?.lastIndexOf('.') ?? -1;
  if (!cookie || dot < 1) return null;
  const userId = cookie.slice(0, dot);
  const given = Buffer.from(cookie.slice(dot + 1));
  const expected = Buffer.from(sign(userId));
  return given.length === expected.length && timingSafeEqual(given, expected) ? userId : null;
}

export async function getUser(): Promise<User | null> {
  const userId = openSession((await cookies()).get(COOKIE)?.value);
  return DEMO_USERS.find((u) => u.id === userId) ?? null;
}
export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) throw new AppError(401, 'Please sign in again.', 'signed_out');
  return user;
}
export async function signIn(userId: string) {
  (await cookies()).set(COOKIE, sealSession(userId), {
    httpOnly: true, sameSite: 'lax', secure: Boolean(process.env.VERCEL), path: '/', maxAge: 60 * 60 * 24 * 7,
  });
}
export async function signOut() {
  (await cookies()).delete(COOKIE);
}
