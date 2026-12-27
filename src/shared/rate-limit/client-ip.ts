import 'server-only';
import { headers } from 'next/headers';
/** The host sets this header. Used only to count requests, never stored with a member. */
export const clientIp = async () => (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
