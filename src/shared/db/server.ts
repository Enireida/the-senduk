import 'server-only';
import { env } from '@/shared/config/env';
import { asUser as runAsUser, connect, type Database, type Tx } from './client';

const store = globalThis as { __sendukDb?: Database };
/** Bypasses row-level security. For system code only; prefer `asUser`. */
export const systemDb = () => (store.__sendukDb ??= connect(env().DATABASE_URL).db);
export const asUser = <T>(userId: string | null, run: (tx: Tx) => Promise<T>) => runAsUser(systemDb(), userId, run);
