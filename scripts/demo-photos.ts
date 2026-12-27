import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { filmLook } from './film-look';

type Entry = { file: string; id: string; title: string; colour: string; crop?: [number, number] };
/** Downloads the demo pictures again and crops them. The results are committed, so this is only needed after the list changed. */
const { photos } = JSON.parse(await readFile('scripts/demo-photos.json', 'utf8')) as { photos: Entry[] };
await mkdir('public/seed', { recursive: true });
for (const p of photos) {
  const res = await fetch(`https://images.unsplash.com/photo-${p.id}?w=1500&q=85&fm=jpg`);
  if (!res.ok) throw new Error(`${p.file}: ${res.status}`);
  let picture = sharp(Buffer.from(await res.arrayBuffer()));
  const { width: w0, height: h0 } = await picture.metadata();
  if (p.crop) { // [centre, top] as shares of the picture, chosen so that no face or shop sign shows
    const [centre, top] = p.crop, height = Math.round(h0 * (1 - top)), width = Math.min(w0, Math.round(height * 0.75));
    picture = picture.extract({ left: Math.max(0, Math.min(w0 - width, Math.round(w0 * centre - width / 2))), top: h0 - height, width, height });
  }
  await writeFile(`public/seed/${p.file}.webp`, await filmLook(await picture.resize(900, 1200, { fit: 'cover' }).png().toBuffer()));
}
