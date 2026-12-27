import { createClient } from '@supabase/supabase-js';
import type { PhotoStore } from '../application/ports';

export const PHOTO_BUCKET = 'photos';
/** The secret key opens everything in the project. Server only. */
export const storageClient = (url: string, secretKey: string) => createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }).storage;
const safe = (path: string) => { if (!/^[\w-]+(\/[\w-]+)*(\.webp)?$/.test(path)) throw new Error('Unsafe photo path'); return path; };
const failed = (step: string, error: { message: string }) => new Error(`Photo storage: ${step} failed (${error.message})`);

/** Private bucket: photos leave only through /api/photos, which checks who may see them. `pnpm host` tries it on the real project. */
export function supabasePhotos(url: string, secretKey: string): PhotoStore {
  const bucket = storageClient(url, secretKey).from(PHOTO_BUCKET);
  const store: PhotoStore = {
    async put(folder, files) {
      const results = await Promise.all(files.map(f => bucket.upload(safe(`${folder}/${f.name}`), f.data, { contentType: 'image/webp', upsert: false })));
      const bad = results.find(r => r.error);
      if (bad?.error) { await store.remove(folder).catch(() => {}); throw failed('upload', bad.error); }
    },
    async read(folder, name) {
      const { data, error } = await bucket.download(safe(`${folder}/${name}`));
      if (data) return Buffer.from(await data.arrayBuffer());
      const status = error && 'status' in error ? Number(error.status) : 0;
      if (status === 400 || status === 404) return null; // both mean "no such file"
      throw failed('download', error ?? { message: 'no data' });
    },
    async remove(folder) {
      const { data, error } = await bucket.list(safe(folder));
      if (error) throw failed('list', error);
      if (!data.length) return;
      const gone = await bucket.remove(data.map(f => `${folder}/${f.name}`));
      if (gone.error) throw failed('remove', gone.error);
    }
  };
  return store;
}
