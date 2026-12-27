'use client';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Notice } from '@/shared/ui/feedback';
import { AlertIcon, CameraIcon } from '@/shared/ui/icons';
import type { Photo as PhotoData, PhotoChange } from '../application/photos';
import { MAX_PHOTOS } from '../domain/listing';
import { changePhotoAction } from './actions';
import { Photo } from './photo';

type Problem = Parameters<ReturnType<typeof useTranslations<'PhotoErrors'>>>[0];
/** Smaller upload on mobile data. The server still re-encodes and checks everything. */
async function shrink(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * k); canvas.height = Math.round(bitmap.height * k);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    return await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.88));
  } catch { return null; }
}
export function PhotoEditor({ listingId, initial, defectNeeded, error }: { listingId: string; initial: PhotoData[]; defectNeeded: boolean; error?: string }) {
  const t = useTranslations('Photos'), te = useTranslations('PhotoErrors'), [photos, setPhotos] = useState(initial), [left, setLeft] = useState(0), [problem, setProblem] = useState<Problem | null>(null), input = useRef<HTMLInputElement>(null);
  const busy = left > 0;
  async function add(list: File[]) {
    setProblem(null);
    const files = list.slice(0, MAX_PHOTOS - photos.length);
    if (files.length < list.length) setProblem('photo_limit');
    setLeft(files.length);
    for (const file of files) { // one at a time keeps the chosen order
      const body = await shrink(file);
      if (!body) setProblem('photo_type');
      else try {
        const r = await fetch(`/api/listings/${listingId}/photos`, { method: 'POST', body }), data = await r.json() as { photos: PhotoData[] } | { error: Problem };
        if ('photos' in data) setPhotos(data.photos); else setProblem(data.error);
      } catch { setProblem('offline'); }
      setLeft(n => n - 1);
    }
  }
  async function change(id: string, what: PhotoChange) {
    const before = photos;
    setProblem(null); setLeft(1);
    if (what === 'defect') setPhotos(before.map(p => (p.id === id ? { ...p, showsDefect: !p.showsDefect } : p))); // answers the tap at once
    try { const r = await changePhotoAction(listingId, id, what); if ('photos' in r) setPhotos(r.photos); else { setPhotos(before); setProblem(r.error); } } catch { setPhotos(before); setProblem('offline'); }
    setLeft(0);
  }
  const small = 'min-h-11 cursor-pointer px-1 text-left text-sm font-semibold underline underline-offset-4 disabled:cursor-default disabled:text-muted';
  return <section aria-labelledby="photos-title" data-error={error ? '' : undefined} className="grid gap-4">
    <div><h2 id="photos-title" className="text-2xl">{t('title')}</h2><p className="mt-1 text-muted">{t('hint', { max: MAX_PHOTOS })}</p>{defectNeeded && <p className="mt-1 font-semibold">{t('defectHint')}</p>}</div>
    {error && <p className="flex items-center gap-1.5 text-sm font-medium text-cherry"><AlertIcon size={16} />{error}</p>}
    {problem && <Notice tone="error">{te(problem)}</Notice>}
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {photos.map((p, i) => <li key={p.id} className="min-w-0"><div className="relative overflow-hidden rounded-photo bg-line"><Photo path={p.path} width={p.width} height={p.height} alt={t('alt', { n: i + 1 })} sizes="(min-width: 640px) 220px, 50vw" className="aspect-3/4 w-full object-cover" />{i === 0 && <span className="absolute bottom-2 left-0 bg-ink px-2 py-0.5 text-sm font-semibold text-paper">{t('main')}</span>}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={p.showsDefect} disabled={busy} onChange={() => void change(p.id, 'defect')} className="size-4 accent-cherry" />{t('defect')}</label>
          {i > 0 && <button type="button" disabled={busy} onClick={() => void change(p.id, 'first')} className={small} aria-label={t('makeFirstN', { n: i + 1 })}>{t('makeFirst')}</button>}
          <button type="button" disabled={busy} onClick={() => void change(p.id, 'remove')} className={small} aria-label={t('removeN', { n: i + 1 })}>{t('remove')}</button></div></li>)}
      {photos.length < MAX_PHOTOS && <li><button type="button" disabled={busy} onClick={() => input.current?.click()} className="flex aspect-3/4 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-photo border-2 border-dashed border-control bg-surface p-3 text-center font-semibold hover:border-ink disabled:cursor-default"><CameraIcon size={32} />{busy ? t('working') : t('add')}</button></li>}
    </ul>
    <input ref={input} type="file" accept="image/*" multiple hidden aria-label={t('add')} onChange={e => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) void add(files); }} />
    <p role="status" className="sr-only">{busy ? t('working') : t('count', { n: photos.length })}</p>
  </section>;
}
