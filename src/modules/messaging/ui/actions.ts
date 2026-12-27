'use server';
import { getLocale } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { redirect } from '@/i18n/navigation';
import { isUuid } from '@/modules/catalog/domain/listing';
import { currentUser } from '@/modules/identity';
import { systemDb } from '@/shared/db/server';
import { allow } from '@/shared/rate-limit';
import { blockMember, cleanMessage, markRead, sendMessage, startConversation, unblockMember } from '../application/conversations';

export type SendProblem = 'signed_out' | 'suspended' | 'too_many' | 'empty' | 'not_found' | 'blocked';
async function writer(id: string, text: string): Promise<{ id: string; body: string } | SendProblem> {
  const { member } = await currentUser(), body = cleanMessage(text), db = systemDb();
  if (!member) return 'signed_out';
  if (member.suspended) return 'suspended';
  if (!isUuid(id)) return 'not_found';
  if (!body) return 'empty';
  return (await allow(db, `message:${member.id}`, 20, 60)) && (await allow(db, `messages:${member.id}`, 500, 86400)) ? { id: member.id, body } : 'too_many';
}
export async function startAction(listingId: string, text: string): Promise<SendProblem> {
  const w = await writer(listingId, text);
  if (typeof w === 'string') return w;
  const r = await startConversation(systemDb(), w.id, listingId, w.body);
  if (typeof r === 'string') return r;
  return redirect({ href: { pathname: '/inbox/[id]', params: { id: r.id } }, locale: await getLocale() });
}
export async function sendAction(conversationId: string, text: string): Promise<'sent' | SendProblem> {
  const w = await writer(conversationId, text);
  if (typeof w === 'string') return w;
  const r = await sendMessage(systemDb(), w.id, conversationId, w.body);
  revalidatePath('/', 'layout');
  return r;
}
export async function readAction(conversationId: string): Promise<void> {
  const { member } = await currentUser();
  if (!member || !isUuid(conversationId)) return;
  await markRead(systemDb(), member.id, conversationId);
  revalidatePath('/', 'layout');
}
export async function blockAction(userId: string, on: boolean): Promise<void> {
  const { member } = await currentUser(), db = systemDb();
  if (!member || !isUuid(userId) || userId === member.id || !(await allow(db, `block:${member.id}`, 60, 3600))) return;
  await (on ? blockMember : unblockMember)(db, member.id, userId);
  revalidatePath('/', 'layout');
}
