import { createHash, timingSafeEqual } from 'node:crypto';
import { runDue } from '@/modules/orders/application/move';
import { env } from '@/shared/config/env';
import { systemDb } from '@/shared/db/server';
const hash = (s: string) => createHash('sha256').update(s).digest();
/** For a scheduler: moves orders whose time is over. Repeating it is harmless. */
export async function POST(request: Request) {
  const secret = env().WORKER_SECRET, given = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!secret || !timingSafeEqual(hash(given), hash(secret))) return Response.json({ error: 'unauthorised' }, { status: 401 });
  const { moved, failed } = await runDue(systemDb(), 'all');
  return Response.json({ moved, failed: failed.length }, { status: failed.length ? 500 : 200 });
}
