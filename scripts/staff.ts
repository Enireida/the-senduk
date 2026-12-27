/** `pnpm staff <username>`: gives a local account access to moderation. Never for a real database. */
import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { connect } from '../src/shared/db/client';
import { auditLog, profiles, users } from '../src/shared/db/schema';
const [username, file = '.local/dev.url'] = process.argv.slice(2);
if (!username) throw new Error('Usage: pnpm staff <username>, while pnpm dev is running');
const url = readFileSync(file, 'utf8').trim();
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw new Error('Local databases only.');
const { db, close } = connect(url, 1);
const [p] = await db.select().from(profiles).where(eq(profiles.username, username));
if (p) await db.transaction(async tx => { await tx.update(users).set({ role: 'support' }).where(eq(users.id, p.userId)); await tx.insert(auditLog).values({ action: 'staff.grant_local', targetType: 'user', targetId: p.userId }); });
console.log(p ? `${username} can now open the moderation page.` : 'No such member.');
await close();
if (!p) process.exitCode = 1;
