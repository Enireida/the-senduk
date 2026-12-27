import sharp from 'sharp';
/** Fine grain from a fixed seed, so the same picture always comes out the same. */
function grain(width: number, height: number, strength: number) {
  const raw = Buffer.alloc(width * height);
  let r = 7;
  for (let i = 0; i < raw.length; i++) { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; raw[i] = Math.max(0, Math.min(255, 128 + (((r >> 8) % 200) - 100) * strength)); }
  return sharp(raw, { raw: { width, height, channels: 1 } }).blur(0.5).toColourspace('srgb').png().toBuffer();
}
/** Old film: lifted blacks, warm whites, dark corners. For demo pictures only. Members' photos keep their true colours. */
export async function filmLook(picture: Buffer) {
  const { data, info } = await sharp(picture).removeAlpha().modulate({ saturation: 0.96 }).linear([0.95, 0.92, 0.82], [18, 13, 14]).png().toBuffer({ resolveWithObject: true });
  const corners = Buffer.from(`<svg width="${info.width}" height="${info.height}"><defs><radialGradient id="g" r=".78"><stop offset=".55" stop-color="#3a1408" stop-opacity="0"/><stop offset="1" stop-color="#3a1408" stop-opacity=".34"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  return sharp(data).composite([{ input: corners }, { input: await grain(info.width, info.height, 0.42), blend: 'soft-light' }]).webp({ quality: 78 }).toBuffer();
}
