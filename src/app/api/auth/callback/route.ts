import { NextResponse, type NextRequest } from 'next/server';
import { supabase } from '@/modules/identity/infrastructure/supabase-auth';
import { env } from '@/shared/config/env';
/** Return point for Google, e-mail confirmation and new passwords. Always redirects inside the app. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code'), e = env();
  if (e.AUTH_PROVIDER === 'supabase' && code) { const { error } = await (await supabase()).auth.exchangeCodeForSession(code); if (!error) return NextResponse.redirect(new URL(request.nextUrl.searchParams.get('next') === 'password' ? '/fjalekalimi-i-ri' : '/llogaria', e.APP_URL)); }
  return NextResponse.redirect(new URL('/hyr', e.APP_URL));
}
