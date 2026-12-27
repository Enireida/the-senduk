'use client';
import { useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useEffect, useRef, useState, useTransition } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import type { FormOptions } from '@/modules/catalog/application/read-listings';
import { colours, conditions } from '@/modules/catalog/domain/listing';
import { ColourDot } from '@/modules/catalog/ui/colour-dot';
import { Button } from '@/shared/ui/button';
import { CityField } from '@/shared/ui/city-field';
import { Choices } from '@/shared/ui/choices';
import { SelectField, TextField } from '@/shared/ui/fields';
import { TornSheet } from '@/shared/ui/sheet';
import { ChevronIcon, CloseIcon, FilterIcon, SearchIcon } from '@/shared/ui/icons';
import { countFilters, forWhom, MAX_QUERY, rawQuery, readSearch, type Search, sorts, toQuery } from '../domain/filters';

type Props = { search: Search; options: FormOptions; count: string | null; prices: { min: string | null; max: string | null }; children: ReactNode };
const same = (a: Search, b: Search) => JSON.stringify(toQuery(a)) === JSON.stringify(toQuery(b));

export function SearchView({ search, options, count, prices, children }: Props) {
  const t = useTranslations('Search'), tl = useTranslations('Listing'), router = useRouter(), [pending, start] = useTransition(), sheet = useRef<HTMLDialogElement>(null), [open, setOpen] = useState(false);
  // The address bar is the only memory of a search. The form keeps its own state while typing, and is
  // rebuilt only when the address changed for another reason: a removed filter, the Back button, a link.
  const [shown, setShown] = useState(search), [sent, setSent] = useState<Search[]>([]), [version, setVersion] = useState(0);
  if (!same(shown, search)) {
    const mine = sent.findIndex(s => same(s, search));
    setShown(search);
    if (mine < 0) setVersion(v => v + 1);
    setSent(mine < 0 ? [] : sent.slice(mine + 1));
  }
  const go = (next: Search) => { const s = { ...next, page: 1 }; if (same(s, search) && !sent.length) return; setSent(list => [...list, s]); start(() => router.push({ pathname: '/search', query: toQuery(s) }, { scroll: false })); };
  /** The words and the order belong to other forms, so the filters always travel with the latest of those. */
  const latest = sent.at(-1) ?? search;
  const fromFilters = (form: HTMLFormElement, changed?: string) => {
    const raw = rawQuery(new FormData(form));
    if (changed === 'category') delete raw.size;
    if (options.categories.find(c => c.slug === [raw.category].flat()[0])?.wearer) delete raw.wearer;
    return readSearch({ ...raw, q: latest.q, sort: latest.sort });
  };
  useEffect(() => { if (open) sheet.current?.showModal(); }, [open]);
  const filters = countFilters(search), clear = readSearch({ q: search.q, sort: search.sort }), category = options.categories.find(c => c.slug === search.category);
  const without = (patch: Partial<Search>) => ({ pathname: '/search' as const, query: toQuery({ ...search, ...patch, page: 1 }) });
  const chips = [
    ...(category ? [{ label: category.name, href: without({ category: null, sizes: [] }) }] : []), ...(search.wearer ? [{ label: tl(`wearer.${search.wearer}`), href: without({ wearer: null }) }] : []), ...search.sizes.map(s => ({ label: t('sizeChip', { size: s }), href: without({ sizes: search.sizes.filter(x => x !== s) }) })),
    ...search.conditions.map(c => ({ label: tl(`condition.${c}`), href: without({ conditions: search.conditions.filter(x => x !== c) }) })), ...search.colours.map(c => ({ label: tl(`colour.${c}`), href: without({ colours: search.colours.filter(x => x !== c) }) })),
    ...(prices.min || prices.max ? [{ label: prices.min && prices.max ? t('priceBetween', { min: prices.min, max: prices.max }) : prices.min ? t('priceFrom', { min: prices.min }) : t('priceTo', { max: prices.max! }), href: without({ min: null, max: null }) }] : []),
    ...(search.city ? [{ label: search.city, href: without({ city: null }) }] : [])
  ];
  return <div className="grid gap-6">
    <h1 className="sr-only">{t('title')}</h1>
    <form key={`q${version}`} role="search" action="" onSubmit={e => { e.preventDefault(); const q = new FormData(e.currentTarget).get('q'); go(readSearch({ ...toQuery(latest), q: String(q), sort: undefined })); }} className="flex gap-2">
      <label htmlFor="q" className="sr-only">{t('label')}</label>
      <input id="q" name="q" type="search" enterKeyHint="search" autoComplete="off" maxLength={MAX_QUERY} defaultValue={search.q} placeholder={t('placeholder')} className="min-h-13 min-w-0 grow rounded-control border-2 border-control bg-surface px-4 font-sans text-lg placeholder:text-muted" />
      <Button type="submit" aria-label={t('submit')}><SearchIcon /><span className="hidden sm:inline">{t('submit')}</span></Button>
    </form>
    <div className="grid items-start gap-8 lg:grid-cols-[18rem_1fr] lg:gap-10">
      <aside aria-label={t('filters')} className="hidden lg:block"><TornSheet><FilterForm key={`f${version}`} search={search} options={options} onChange={(form, name) => go(fromFilters(form, name))} /></TornSheet></aside>
      <div className="grid min-w-0 gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="font-display text-xl font-bold">{pending ? t('working') : count}</p>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <span className="grow lg:hidden"><Button look="secondary" wide onPress={() => setOpen(true)}><FilterIcon size={20} /><span className="whitespace-nowrap">{filters ? t('filtersN', { n: filters }) : t('filters')}</span></Button></span>
            <div className="relative grow"><label htmlFor="sort" className="sr-only">{t('sort')}</label>
              <select key={`s${version}${search.sort}`} id="sort" defaultValue={search.sort} onChange={e => go({ ...latest, sort: e.target.value as Search['sort'] })} className="min-h-12 w-full appearance-none text-ellipsis rounded-control border-2 border-control bg-surface py-2 pr-10 pl-3.5">{sorts.filter(s => s !== 'relevant' || search.q).map(s => <option key={s} value={s}>{t(`sorts.${s}`)}</option>)}</select>
              <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center"><ChevronIcon size={18} /></span></div>
          </div>
        </div>
        {chips.length > 0 && <ul aria-label={t('active')} className="flex flex-wrap items-center gap-2">
          {chips.map(c => <li key={c.label}><Link href={c.href} scroll={false} aria-label={t('removeFilter', { name: c.label })} className="inline-flex min-h-11 items-center gap-2 rounded-control bg-ink px-3.5 text-sm font-medium text-surface">{c.label}<CloseIcon size={16} /></Link></li>)}
          <li><Link href={{ pathname: '/search', query: toQuery(clear) }} scroll={false} className="inline-flex min-h-11 items-center px-2 underline underline-offset-4">{t('clear')}</Link></li>
        </ul>}
        <div aria-busy={pending} className={pending ? 'opacity-50 transition-opacity' : 'transition-opacity'}>{children}</div>
      </div>
    </div>
    {open && <dialog ref={sheet} aria-labelledby="sheet-title" onClose={() => setOpen(false)} className="m-0 h-dvh max-h-none w-full max-w-none bg-paper p-0 text-ink backdrop:bg-ink/60 sm:ml-auto sm:max-w-md">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-4 py-2"><h2 id="sheet-title" className="text-2xl">{t('filters')}</h2><button type="button" onClick={() => sheet.current?.close()} aria-label={t('close')} className="grid size-12 cursor-pointer place-items-center"><CloseIcon /></button></div>
      <div className="px-4 pt-5"><FilterForm search={search} options={options} onSubmit={form => { go(fromFilters(form)); sheet.current?.close(); }} /></div>
    </dialog>}
  </div>;
}

/** In the side column every change searches at once. In the phone sheet the person presses the button when ready. */
function FilterForm({ search, options, onChange, onSubmit }: { search: Search; options: FormOptions; onChange?: (form: HTMLFormElement, changed?: string) => void; onSubmit?: (form: HTMLFormElement) => void }) {
  const t = useTranslations('Search'), tl = useTranslations('Listing'), [slug, setSlug] = useState(search.category ?? ''), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const category = options.categories.find(c => c.slug === slug), sizes = options.sizes.filter(s => s.system === category?.system);
  useEffect(() => () => clearTimeout(timer.current), []);
  const changed = (e: FormEvent<HTMLFormElement>) => {
    if (!onChange) return;
    const form = e.currentTarget, { name } = e.target as HTMLInputElement;
    clearTimeout(timer.current);
    if (name === 'min' || name === 'max') timer.current = setTimeout(() => onChange(form), 700); else onChange(form, name);
  };
  return <form noValidate onChange={changed} onSubmit={e => { e.preventDefault(); clearTimeout(timer.current); (onSubmit ?? onChange)?.(e.currentTarget); }} className="grid gap-7">
    <SelectField name="category" label={t('category')} defaultValue={search.category ?? ''} onChange={setSlug} options={[{ value: '', label: t('allCategories') }, ...options.categories.map(c => ({ value: c.slug, label: c.name }))]} />
    {!category?.wearer && <SelectField name="wearer" label={t('wearer')} defaultValue={search.wearer ?? ''} options={[{ value: '', label: t('anyWearer') }, ...forWhom.map(w => ({ value: w, label: tl(`wearer.${w}`) }))]} />}
    {sizes.length > 0 && <Choices key={slug} type="checkbox" name="size" legend={t('size')} columns="grid-cols-3" defaultValue={slug === search.category ? search.sizes : []} options={sizes.map(s => ({ value: s.label, label: s.label }))} />}
    <fieldset><legend className="mb-1.5 font-display text-lg">{t('price')}</legend><div className="grid grid-cols-2 gap-3"><TextField name="min" inputMode="numeric" maxLength={9} label={t('min')} defaultValue={String(search.min ?? '')} /><TextField name="max" inputMode="numeric" maxLength={9} label={t('max')} defaultValue={String(search.max ?? '')} /></div></fieldset>
    <CityField name="city" label={t('city')} defaultValue={search.city ?? ''} options={[{ value: '', label: t('allCities') }]} />
    <Choices type="checkbox" name="condition" legend={t('condition')} columns="" plain defaultValue={search.conditions} options={conditions.map(c => ({ value: c, label: tl(`condition.${c}`) }))} />
    <Choices type="checkbox" name="colour" legend={t('colour')} columns="grid-cols-1" plain defaultValue={search.colours} options={colours.map(c => ({ value: c, label: tl(`colour.${c}`), mark: <ColourDot colour={c} /> }))} />
    {onSubmit && <div className="sticky bottom-0 -mx-4 border-t border-line bg-surface p-4"><Button type="submit" wide>{t('show')}</Button></div>}
  </form>;
}
