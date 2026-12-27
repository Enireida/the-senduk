'use server';
import { getLocale } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { redirect } from '@/i18n/navigation';
import { isUuid, parsePrice } from '@/modules/catalog/domain/listing';
import { currentUser } from '@/modules/identity';
import { systemDb } from '@/shared/db/server';
import { allow } from '@/shared/rate-limit';
import { setBundled } from '../application/bundles';
import { type DealProblem, makeOffer, respondToOffer } from '../application/offers';
import { MAX_BUNDLE, type OfferAction } from '../domain/offer';

export type OfferError = DealProblem | 'signed_out' | 'suspended' | 'too_many' | 'full';
async function dealer(limit: string, count: number): Promise<{ id: string } | OfferError> {
  const { member } = await currentUser();
  if (!member) return 'signed_out';
  if (member.suspended) return 'suspended';
  return (await allow(systemDb(), `${limit}:${member.id}`, count, 3600)) ? member : 'too_many';
}
export async function offerAction(listingIds: string[], amount: string): Promise<OfferError> {
  const m = await dealer('offer', 30);
  if (typeof m === 'string') return m;
  if (!Array.isArray(listingIds) || listingIds.length > MAX_BUNDLE || !listingIds.every(id => typeof id === 'string' && isUuid(id))) return 'not_found';
  const r = await makeOffer(systemDb(), m.id, listingIds, parsePrice(String(amount)) ?? 0);
  if ('problem' in r) return r.problem;
  revalidatePath('/', 'layout');
  return redirect({ href: { pathname: '/inbox/[id]', params: { id: r.conversationId } }, locale: await getLocale() });
}
const actions: OfferAction[] = ['accept', 'decline', 'counter', 'withdraw'];
export async function respondAction(offerId: string, action: OfferAction, amount: string): Promise<'done' | OfferError> {
  const m = await dealer('answer', 120);
  if (typeof m === 'string') return m;
  if (!isUuid(String(offerId)) || !actions.includes(action)) return 'not_found';
  const r = await respondToOffer(systemDb(), m.id, offerId, action, action === 'counter' ? parsePrice(String(amount)) : null);
  revalidatePath('/', 'layout');
  return 'problem' in r ? r.problem : 'done';
}
export async function bundleAction(listingId: string, on: boolean): Promise<'done' | OfferError> {
  const m = await dealer('bundle', 300);
  if (typeof m === 'string') return m;
  if (!isUuid(String(listingId))) return 'not_found';
  const r = await setBundled(systemDb(), m.id, listingId, on === true);
  revalidatePath('/', 'layout');
  return r;
}
