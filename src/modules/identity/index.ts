import 'server-only';
import { cache } from 'react';
import { env } from '@/shared/config/env';
import { systemDb } from '@/shared/db/server';
import { getMember } from './application/account';
import { mockAuth } from './infrastructure/mock-auth';
import { supabaseAuth } from './infrastructure/supabase-auth';

export type { Member } from './application/account';
export const auth = () => (env().AUTH_PROVIDER === 'mock' ? mockAuth : supabaseAuth);
/** Once per request. `identity` without `member` means registration is not finished. */
export const currentUser = cache(async () => {
  const identity = await auth().getIdentity();
  return { identity, member: identity ? await getMember(systemDb(), identity.id) : null };
});
