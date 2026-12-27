import { createServerClient } from '@supabase/ssr';
import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intl = createMiddleware(routing);
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (process.env.AUTH_PROVIDER !== 'supabase' || !url || !key) return intl(request);
  const fresh: Parameters<NonNullable<Parameters<typeof createServerClient>[2]['cookies']['setAll']>>[] = [];
  const client = createServerClient(url, key, { cookies: {
    getAll: () => request.cookies.getAll(),
    setAll: (list, extra) => { list.forEach(c => request.cookies.set(c.name, c.value)); fresh.push([list, extra]); }
  } });
  await client.auth.getClaims(); // refreshes an expired session
  const response = intl(request); // built after the refresh, so pages receive the new cookies
  for (const [list, extra] of fresh) { list.forEach(c => response.cookies.set(c.name, c.value, c.options)); Object.entries(extra ?? {}).forEach(([k, v]) => response.headers.set(k, v)); }
  return response;
}
export const config = { matcher: ['/((?!api|_next|_vercel|.*\\..*).*)', '/profili/:path*', '/en/member/:path*'] /* usernames may contain a dot */ };
