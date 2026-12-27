import 'server-only';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { env } from '@/shared/config/env';
import type { PhotoStore } from '../application/ports';

// MOCK. Files on this computer; env.ts refuses it outside local and test. The Supabase Storage adapter comes with the Supabase project.
const at = (...parts: string[]) => {
  if (parts.some(p => !/^[\w-]+(\/[\w-]+)*(\.webp)?$/.test(p))) throw new Error('Unsafe photo path');
  return join(/* turbopackIgnore: true */ process.cwd(), process.env.MOCK_PHOTO_DIR ?? '.local/photos', ...parts);
};
const mockStore: PhotoStore = {
  async put(folder, files) { await mkdir(at(folder), { recursive: true }); await Promise.all(files.map(f => writeFile(at(folder, f.name), f.data))); },
  read: (folder, name) => readFile(at(folder, name)).catch(() => null),
  remove: folder => rm(at(folder), { recursive: true, force: true })
};
export const photoStore = (): PhotoStore | null => (env().STORAGE_PROVIDER === 'mock' ? mockStore : null);
