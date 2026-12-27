import 'server-only';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { env } from '@/shared/config/env';
import { currentUser, type Member } from '.';

/** For pages and form actions: sends visitors to sign in, and half-registered people to finish. */
export async function requireMember(): Promise<Member> {
  const { identity, member } = await currentUser(), locale = await getLocale();
  if (!identity) return redirect({ href: '/sign-in', locale });
  return member ?? redirect({ href: '/welcome', locale });
}
/** Staff tools stay closed outside local and test until staff sign in with MFA (docs/OPEN_QUESTIONS.md). */
export const isStaff = (m: Member | null) => !!m && !m.suspended && (m.role === 'support' || m.role === 'admin') && ['local', 'test'].includes(env().APP_ENV);
