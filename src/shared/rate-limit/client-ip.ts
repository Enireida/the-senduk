import 'server-only';
import { headers } from 'next/headers';
import { env } from '@/shared/config/env';
/** Used only to count requests, never stored with a member. */
export const clientIp = async () => (await headers()).get(env().CLIENT_IP_HEADER)?.split(',')[0]?.trim() || 'local';
