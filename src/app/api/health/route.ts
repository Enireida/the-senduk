import { sql } from 'drizzle-orm';
import { systemDb } from '@/shared/db/server';
export const dynamic = 'force-dynamic';
export async function GET() {
  try { await systemDb().execute(sql`select 1`); return Response.json({ ok: true }); } catch { return Response.json({ ok: false }, { status: 503 }); }
}
