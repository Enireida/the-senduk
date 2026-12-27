'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/shared/ui/button';
import { CityField } from '@/shared/ui/city-field';
import { Choices } from '@/shared/ui/choices';
import { Notice } from '@/shared/ui/feedback';
import { SelectField, TextField } from '@/shared/ui/fields';
import { Card } from '@/shared/ui/sheet';
import type { FormOptions } from '../application/read-listings';
import type { Photo } from '../application/photos';
import { colours, type Condition, conditions, LIMITS, type ListingInput, needsDefectPhoto, parcelSizes, wearers } from '../domain/listing';
import { type ListingState, publishListingAction, saveListingAction } from './actions';
import { ColourDot } from './colour-dot';
import { PhotoEditor } from './photo-editor';

const Section = ({ title, children }: { title: string; children: ReactNode }) => <Card><section className="grid gap-5"><h2 className="text-2xl">{title}</h2>{children}</section></Card>;
export function ListingForm({ id, live, initial, photos, options, minPrice }: { id: string; live: boolean; initial: ListingInput; photos: Photo[]; options: FormOptions; minPrice: string }) {
  const t = useTranslations('Sell'), te = useTranslations('ListingErrors'), tc = useTranslations('Listing'), form = useRef<HTMLFormElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [state, setState] = useState<ListingState>({ status: 'idle' }), [categoryId, setCategory] = useState(initial.categoryId ?? ''), [condition, setCondition] = useState(initial.condition), [pending, start] = useTransition(), [offline, setOffline] = useState(false);
  const category = options.categories.find(c => c.id === categoryId), errors = state.status === 'errors' ? state.errors : {}, err = (k: keyof typeof errors) => (errors[k] ? te(errors[k], { min: minPrice }) : undefined);
  const unsaved = useRef<FormData | null>(null);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (unsaved.current) e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    // Leaving by a link inside the site: send the last second of typing.
    return () => { window.removeEventListener('beforeunload', warn); clearTimeout(timer.current); if (!live && unsaved.current) void saveListingAction(id, unsaved.current); };
  }, [id, live]);
  useEffect(() => { if (state.status === 'errors') form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-error] input:not([hidden]), [data-error] button')?.focus(); }, [state]);
  const run = (action: typeof saveListingAction, quiet = false) => { clearTimeout(timer.current); const data = new FormData(form.current!); unsaved.current = null; start(async () => {
    try { const r = await action(id, data); setOffline(false); if (r.status !== 'saved') unsaved.current ??= data; setState(old => (quiet && old.status === 'errors' && r.status === 'saved' ? old : r)); }
    catch (e) { if (e instanceof Error && 'digest' in e) { unsaved.current = null; throw e; } unsaved.current ??= data; setOffline(true); } }); };
  // Only unfinished items save themselves. Changes to a public item wait for the button.
  const changed = (e: FormEvent<HTMLFormElement>) => {
    if (!(e.target as HTMLInputElement).name) return; // photo controls save on their own
    unsaved.current = new FormData(form.current!);
    if (state.status === 'saved') setState({ status: 'idle' });
    if (!live) { clearTimeout(timer.current); timer.current = setTimeout(() => run(saveListingAction, true), 1000); }
  };
  return <form ref={form} noValidate onChange={changed} onSubmit={e => { e.preventDefault(); run(live ? saveListingAction : publishListingAction); }} className="grid gap-7">
    <Card><PhotoEditor listingId={id} initial={photos} defectNeeded={needsDefectPhoto(condition)} error={err('photos')} /></Card>
    <Section title={t('what')}>
      <TextField name="title" label={t('titleLabel')} hint={t('titleHint')} maxLength={LIMITS.title} defaultValue={initial.title} error={err('title')} />
      <SelectField name="categoryId" label={t('category')} placeholder={t('choose')} options={options.categories.map(c => ({ value: c.id, label: c.name }))} defaultValue={initial.categoryId ?? ''} onChange={setCategory} error={err('categoryId')} />
      {category?.system && <SelectField key={category.system} name="sizeId" label={t('size')} placeholder={t('choose')} options={options.sizes.filter(s => s.system === category.system).map(s => ({ value: s.id, label: s.label }))} defaultValue={initial.categoryId === categoryId ? (initial.sizeId ?? '') : ''} error={err('sizeId')} />}
      {category && !category.wearer && <Choices name="wearer" legend={t('wearer')} defaultValue={initial.wearer ? [initial.wearer] : []} error={err('wearer')} options={wearers.map(w => ({ value: w, label: tc(`wearer.${w}`) }))} />}
      {!!category?.fields.length && <fieldset><legend className="font-semibold">{t('measurements')}</legend><p className="mb-3 text-sm text-muted">{t('measurementsHint')}</p><div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{category.fields.map(f => <TextField key={f.key} name={`m_${f.key}`} inputMode="numeric" maxLength={3} label={f.required ? f.label : t('optional', { label: f.label })} defaultValue={String(initial.measurements[f.key] ?? '')} error={err(`m_${f.key}`)} />)}</div></fieldset>}
      <div className="grid gap-5 sm:grid-cols-2"><TextField name="brand" label={t('optional', { label: t('brand') })} maxLength={LIMITS.brand} defaultValue={initial.brand} error={err('brand')} /><TextField name="material" label={t('optional', { label: t('material') })} maxLength={LIMITS.material} defaultValue={initial.material} error={err('material')} /></div>
      <Choices type="checkbox" name="colours" legend={t('optional', { label: t('colours') })} hint={t('coloursHint')} columns="grid-cols-2 sm:grid-cols-3" defaultValue={initial.colours} options={colours.map(c => ({ value: c, label: tc(`colour.${c}`), mark: <ColourDot colour={c} /> }))} />
    </Section>
    <Section title={t('state')}>
      <Choices name="condition" legend={t('condition')} columns="" defaultValue={initial.condition ? [initial.condition] : []} onChange={v => setCondition(v as Condition)} error={err('condition')} options={conditions.map(c => ({ value: c, label: tc(`condition.${c}`), text: tc(`conditionText.${c}`) }))} />
      <TextField name="description" multiline label={t('description')} hint={t('descriptionHint')} maxLength={LIMITS.description} defaultValue={initial.description} error={err('description')} />
    </Section>
    <Section title={t('sale')}>
      <TextField name="price" inputMode="numeric" label={t('price')} hint={t('priceHint', { min: minPrice })} maxLength={12} defaultValue={String(initial.price ?? '')} error={err('price')} />
      <Choices name="parcelSize" legend={t('parcel')} defaultValue={initial.parcelSize ? [initial.parcelSize] : []} error={err('parcelSize')} options={parcelSizes.map(p => ({ value: p, label: t(`parcels.${p}`), text: t(`parcelText.${p}`) }))} />
      <CityField name="city" label={t('city')} defaultValue={initial.city ?? ''} placeholder={t('choose')} error={err('city')} />
    </Section>
    <div className="grid gap-4">
      {errors.phone && <Notice tone="error">{te('phone')} <Link href="/account" className="font-semibold underline underline-offset-4">{t('verifyPhone')}</Link></Notice>}
      {state.status === 'errors' && Object.keys(errors).some(k => k !== 'phone') && <Notice tone="error">{t('fix')}</Notice>}
      {state.status === 'failed' && <Notice tone="error">{t(`problem.${state.message}`)}</Notice>}
      {offline && <Notice tone="error">{t('offline')}</Notice>}
      <div className="flex flex-wrap items-center gap-4"><Button type="submit" isDisabled={pending}>{t(live ? 'save' : 'publish')}</Button><span role="status" className="text-muted">{pending ? t('saving') : state.status === 'saved' ? t(live ? 'saved' : 'draftSaved') : ''}</span></div>
    </div>
  </form>;
}
