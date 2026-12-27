import 'server-only';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { env } from '@/shared/config/env';
import type { PhotoStore } from '../application/ports';
import { supabasePhotos } from './supabase-photos';

// MOCK. Files on this computer; env.ts refuses it outside local and test.
const at = (...parts: string[]) => {
  if (parts.some(p => !/^[\w-]+(\/[\w-]+)*(\.webp)?$/.test(p))) throw new Error('Unsafe photo path');
  return join(/* turbopackIgnore: true */ process.cwd(), process.env.MOCK_PHOTO_DIR ?? '.local/photos', ...parts);
};
const mockStore: PhotoStore = {
  async put(folder, files) { await mkdir(at(folder), { recursive: true }); await Promise.all(files.map(f => writeFile(at(folder, f.name), f.data))); },
  read: (folder, name) => readFile(at(folder, name)).catch(() => null),
  remove: folder => rm(at(folder), { recursive: true, force: true })
};
let hosted: PhotoStore | undefined;
export function photoStore(): PhotoStore | null {
  const e = env();
  if (e.STORAGE_PROVIDER === 'supabase') return (hosted ??= supabasePhotos(e.NEXT_PUBLIC_SUPABASE_URL!, e.SUPABASE_SECRET_KEY!));
  return e.STORAGE_PROVIDER === 'mock' ? mockStore : null;
}
