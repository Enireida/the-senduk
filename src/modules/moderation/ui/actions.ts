'use server';
import { revalidatePath } from 'next/cache';
import { isUuid } from '@/modules/catalog/domain/listing';
import { currentUser } from '@/modules/identity';
import { isStaff } from '@/modules/identity/access';
import { systemDb } from '@/shared/db/server';
import { allow } from '@/shared/rate-limit';
import { decide, reportListing } from '../application/moderation';
import { isReason } from '../domain/reasons';

export type ReportState = 'idle' | 'sent' | 'choose' | 'failed';
export async function reportAction(listingId: string, _: ReportState, form: FormData): Promise<ReportState> {
  const { member } = await currentUser(), reason = form.get('reason'), details = form.get('details');
  if (!isReason(reason)) return 'choose';
  if (!member || member.suspended || !isUuid(listingId) || !(await allow(systemDb(), `report:${member.id}`, 20, 86400))) return 'failed';
  return (await reportListing(systemDb(), member.id, listingId, reason, typeof details === 'string' ? details.trim().slice(0, 500) : '')) === 'reported' ? 'sent' : 'failed';
}
export type DecisionState = 'idle' | 'busy';
export async function decideAction(listingId: string, _: DecisionState, form: FormData): Promise<DecisionState> {
  const { member } = await currentUser(), kind = form.get('kind'), reason = form.get('removeReason');
  if (!member || !isStaff(member) || !isUuid(listingId)) return 'idle';
  const decision = kind === 'remove' && isReason(reason) ? { kind, reason } as const : kind === 'dismiss' || kind === 'restore' ? { kind } as const : null;
  const result = decision && await decide(systemDb(), member.id, listingId, decision);
  revalidatePath('/', 'layout');
  return result === 'busy' ? 'busy' : 'idle';
}
