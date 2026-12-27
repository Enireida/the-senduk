import 'server-only';
import sharp from 'sharp';
import type { PhotoProcessor } from '../application/ports';
import { photoWidths } from '../domain/photo';

/** Re-encodes every photo. The output holds pixels only: GPS position, camera data and anything hidden in the file are gone. */
export const processPhoto: PhotoProcessor = async bytes => {
  try {
    const image = sharp(bytes, { limitInputPixels: 50_000_000, failOn: 'error' }), meta = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(meta.format)) return 'photo_type';
    if (Math.min(meta.width, meta.height) < 400) return 'photo_small';
    const upright = image.autoOrient().flatten({ background: '#ffffff' });
    const files = await Promise.all(photoWidths.map(async w => ({ w, out: await upright.clone().resize({ width: w, height: w * 2, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true }) })));
    const { info } = files.at(-1)!.out;
    return { width: info.width, height: info.height, files: files.map(f => ({ name: `${f.w}.webp`, data: f.out.data })) };
  } catch { return 'photo_type'; }
};
