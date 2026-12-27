import { bigint, timestamp, uuid } from 'drizzle-orm/pg-core';

export const id = () => uuid('id').primaryKey().defaultRandom();
export const at = (name: string) => timestamp(name, { withTimezone: true });
export const createdAt = () => at('created_at').notNull().defaultNow();
export const updatedAt = () => at('updated_at').notNull().defaultNow().$onUpdate(() => new Date());
/** Whole units of our smallest currency unit (1 = one lek). Never a float. */
export const amount = (name: string) => bigint(name, { mode: 'number' });
