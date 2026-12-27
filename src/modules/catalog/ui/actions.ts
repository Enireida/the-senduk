'use server';
import { getLocale } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { cities } from '@/config/cities';
import { redirect } from '@/i18n/navigation';
import { currentUser } from '@/modules/identity';
import { requireMember } from '@/modules/identity/access';
import { systemDb } from '@/shared/db/server';
import { allow } from '@/shared/rate-limit';
import { deleteDraft, hideListing, publishListing, saveListing, startListing } from '../application/manage-listing';
import { changePhoto, type Photo, type PhotoChange } from '../application/photos';
import { isUuid, type ListingErrors, readListing } from '../domain/listing';
import { photoStore } from '../infrastructure/photo-store';

export type ListingProblem = 'signed_out' | 'not_found' | 'too_many' | 'suspended';
export type ListingState = { status: 'idle' | 'saved' } | { status: 'errors'; errors: ListingErrors } | { status: 'failed'; message: ListingProblem };

async function seller(id: string): Promise<{ id: string; phoneVerified: boolean } | ListingProblem> {
  const { member } = await currentUser();
  if (!member) return 'signed_out';
  if (member.suspended) return 'suspended';
  if (!isUuid(id)) return 'not_found';
  return (await allow(systemDb(), `listing:${member.id}`, 600, 3600)) ? member : 'too_many';
}
export async function startListingAction() {
  const m = await requireMember();
  if (m.suspended || !(await allow(systemDb(), `draft:${m.id}`, 30, 3600))) return;
  redirect({ href: { pathname: '/sell/[id]', params: { id: await startListing(systemDb(), m.id, m.city) } }, locale: await getLocale() });
}
export async function saveListingAction(id: string, form: FormData): Promise<ListingState> {
  const m = await seller(id);
  if (typeof m === 'string') return { status: 'failed', message: m };
  const r = await saveListing(systemDb(), m.id, id, readListing(form, cities));
  if (r === 'saved') return { status: 'saved' };
  return r === 'not_found' ? { status: 'failed', message: r } : { status: 'errors', errors: r.errors };
}
export async function publishListingAction(id: string, form: FormData): Promise<ListingState> {
  const saved = await saveListingAction(id, form);
  if (saved.status !== 'saved') return saved;
  const m = await seller(id);
  if (typeof m === 'string') return { status: 'failed', message: m };
  const r = await publishListing(systemDb(), m.id, id, m.phoneVerified);
  if (r === 'not_found') return { status: 'failed', message: r };
  if (r !== 'published') return { status: 'errors', errors: r.errors };
  return redirect({ href: { pathname: '/item/[id]', params: { id }, query: { new: '1' } }, locale: await getLocale() });
}
export async function changePhotoAction(id: string, photoId: string, change: PhotoChange): Promise<{ photos: Photo[] } | { error: ListingProblem | 'unavailable' | 'photo_needed' | 'defect_needed' }> {
  const m = await seller(id), store = photoStore();
  if (typeof m === 'string') return { error: m };
  if (!store) return { error: 'unavailable' };
  if (!isUuid(photoId) || !['first', 'defect', 'remove'].includes(change)) return { error: 'not_found' };
  const r = await changePhoto({ db: systemDb(), store }, { userId: m.id, listingId: id, photoId }, change);
  return typeof r === 'string' ? { error: r } : r;
}
export async function hideListingAction(id: string) { const m = await seller(id); if (typeof m !== 'string') await hideListing(systemDb(), m.id, id); revalidatePath('/', 'layout'); }
export async function deleteDraftAction(id: string) {
  const m = await seller(id), store = photoStore();
  if (typeof m !== 'string') for (const path of (await deleteDraft(systemDb(), m.id, id)) ?? []) await store?.remove(path);
  redirect({ href: '/sell', locale: await getLocale() });
}
