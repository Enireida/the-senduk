import { addPhoto } from '@/modules/catalog/application/photos';
import { isUuid } from '@/modules/catalog/domain/listing';
import { processPhoto } from '@/modules/catalog/infrastructure/photo-processing';
import { photoStore } from '@/modules/catalog/infrastructure/photo-store';
import { currentUser } from '@/modules/identity';
import { systemDb } from '@/shared/db/server';
import { allow } from '@/shared/rate-limit';

const MAX_BYTES = 4_000_000; // below the 4.5 MB body limit of the planned host; the browser shrinks photos first
const no = (error: string, status: number) => Response.json({ error }, { status });
const sameOrigin = (r: Request) => { try { return new URL(r.headers.get('origin') ?? '').host === r.headers.get('host'); } catch { return false; } };

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return no('signed_out', 403);
  const { member } = await currentUser(), { id } = await params, store = photoStore(), size = Number(request.headers.get('content-length'));
  if (!member || member.suspended) return no('signed_out', 401);
  if (!isUuid(id)) return no('not_found', 404);
  if (!store) return no('unavailable', 503);
  if (!(size > 0 && size <= MAX_BYTES)) return no('photo_big', 413);
  if (!(await allow(systemDb(), `photo:${member.id}`, 120, 3600))) return no('too_many', 429);
  const result = await addPhoto({ db: systemDb(), store, process: processPhoto }, { userId: member.id, listingId: id }, Buffer.from(await request.arrayBuffer()));
  return typeof result === 'string' ? no(result, result === 'not_found' ? 404 : 422) : Response.json(result);
}
