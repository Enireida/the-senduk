import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { env } from '@/shared/config/env';
import type { AuthError, AuthProvider } from '../application/ports';

export async function supabase() {
  const store = await cookies(), e = env();
  return createServerClient(e.NEXT_PUBLIC_SUPABASE_URL!, e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      // Server Components cannot write cookies; proxy.ts refreshes the session instead.
      setAll: list => { try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch {} }
    }
  });
}
const reason = (code?: string): AuthError =>
  code === 'invalid_credentials' || code === 'email_not_confirmed' ? 'invalid_credentials' : code === 'user_already_exists' || code === 'email_exists' ? 'email_taken' : code === 'weak_password' ? 'weak_password' : code === 'signup_disabled' ? 'signup_closed' : code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' ? 'too_many' : 'unavailable';

/** Written from the Supabase docs; NOT yet run against a Supabase project (see docs/OPEN_QUESTIONS.md). */
export const supabaseAuth: AuthProvider = {
  async getIdentity() {
    const { data } = await (await supabase()).auth.getClaims(), c = data?.claims;
    return c?.sub && typeof c.email === 'string' ? { id: c.sub, email: c.email } : null;
  },
  async signUp(email, password) {
    const { data, error } = await (await supabase()).auth.signUp({ email, password, options: { emailRedirectTo: `${env().APP_URL}/api/auth/callback` } });
    return error ? { ok: false, error: reason(error.code) } : { ok: true, next: data.session ? 'signed_in' : 'check_email' };
  },
  async signIn(email, password) {
    const { error } = await (await supabase()).auth.signInWithPassword({ email, password });
    return error ? { ok: false, error: reason(error.code) } : { ok: true };
  },
  async signOut() { await (await supabase()).auth.signOut({ scope: 'local' }); },
  async requestPasswordReset(email) {
    const { error } = await (await supabase()).auth.resetPasswordForEmail(email, { redirectTo: `${env().APP_URL}/api/auth/callback?next=password` });
    if (error) console.error('Password reset email failed', error.code);
  },
  async setPassword(password) {
    const { auth } = await supabase(), { error } = await auth.updateUser({ password });
    if (error) return { ok: false, error: error.name === 'AuthSessionMissingError' ? 'reset_expired' : reason(error.code) };
    await auth.signOut({ scope: 'others' });
    return { ok: true };
  },
  async googleSignInUrl(redirectTo) {
    const { data } = await (await supabase()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
    return data.url;
  }
};
