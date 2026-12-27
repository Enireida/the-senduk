import { inArray, sql } from 'drizzle-orm';
import type { Database, Tx } from '@/shared/db/client';
import { ledgerAccounts, ledgerEntries, ledgerTransactions } from '@/shared/db/schema';
import type { Entry } from '../domain/postings';

/** Writes one balanced transaction. The key makes a repeat harmless; the database checks the balance again at commit. */
export async function post(tx: Tx, { key, kind, orderId, entries }: { key: string; kind: string; orderId: string; entries: Entry[] }): Promise<boolean> {
  if (!entries.length) return false;
  const [made] = await tx.insert(ledgerTransactions).values({ idempotencyKey: key, kind, orderId }).onConflictDoNothing().returning({ id: ledgerTransactions.id });
  if (!made) return false;
  const codes = [...new Set(entries.map(e => e.account))].sort();
  await tx.insert(ledgerAccounts).values(codes.map(code => ({ code, ownerId: entries.find(e => e.account === code)!.owner ?? null }))).onConflictDoNothing();
  const accounts = await tx.select({ id: ledgerAccounts.id, code: ledgerAccounts.code }).from(ledgerAccounts).where(inArray(ledgerAccounts.code, codes));
  await tx.insert(ledgerEntries).values(entries.map(e => ({ transactionId: made.id, accountId: accounts.find(a => a.code === e.account)!.id, amount: e.amount, currency: 'ALL' })));
  return true;
}
/** Balances by kind of account. Sellers are added up, so no person is shown. */
export const balances = async (db: Database, orderId?: string) => (await db.execute<{ account: string; balance: string }>(sql`
  select regexp_replace(a.code, '^seller:[0-9a-f-]+:', 'seller:') as account, sum(e.amount)::text as balance from ledger_entries e join ledger_accounts a on a.id = e.account_id join ledger_transactions t on t.id = e.transaction_id
  ${orderId ? sql`where t.order_id = ${orderId}` : sql``} group by 1 order by 1`)).map(r => ({ account: r.account, balance: Number(r.balance) }));
