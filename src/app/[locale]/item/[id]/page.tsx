import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Link } from '@/i18n/navigation';
import { getListing, getProfile, type ListingCardData } from '@/modules/catalog/application/read-listings';
import { type Colour, isUuid } from '@/modules/catalog/domain/listing';
import { ColourDot } from '@/modules/catalog/ui/colour-dot';
import { ListingRow } from '@/modules/catalog/ui/listing-row';
import { Photo } from '@/modules/catalog/ui/photo';
import { minPrice } from '@/modules/catalog/application/manage-listing';
import { currentUser } from '@/modules/identity';
import { runDue } from '@/modules/orders/application/move';
import { runningOrder } from '@/modules/orders/application/read-orders';
import { courier } from '@/modules/shipping';
import { ReportForm } from '@/modules/moderation/ui/forms';
import { dealState } from '@/modules/messaging/application/conversations';
import { feeRules, isBundled } from '@/modules/offers/application/bundles';
import { DealPanel } from '@/modules/offers/ui/deal-panel';
import { search } from '@/modules/search/application/search';
import { readSearch } from '@/modules/search/domain/filters';
import { systemDb } from '@/shared/db/server';
import { buyerFee, formatMoney, lek } from '@/shared/money';
import { ChestOpening, Hole } from '@/shared/ui/brand-marks';
import { buttonClass } from '@/shared/ui/button-class';
import { Notice, Tag } from '@/shared/ui/feedback';
import { Leader } from '@/shared/ui/sheet';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> };
const load = cache(async (id: string) => {
  if (!isUuid(id)) return null;
  await runDue(systemDb(), { listingId: id }); // an item whose reservation is over is on sale again
  return getListing(systemDb(), (await currentUser()).member?.id ?? null, id);
});
export async function generateMetadata({ params }: Props): Promise<Metadata> { const f = await load((await params).id); return { title: f?.l.title, description: f?.l.description.slice(0, 160) }; }
export default async function Page({ params, searchParams }: Props) {
  const found = await load((await params).id), t = await getTranslations('Item'), tl = await getTranslations('Listing'), tr = await getTranslations('Report'), locale = await getLocale(), date = await getFormatter();
  if (!found) notFound();
  const { l, seller, photos, own } = found, { member } = await currentUser(), fresh = own && l.status === 'active' && (await searchParams).new === '1';
  const fees = await feeRules(systemDb()), deal = member && !own ? await dealState(systemDb(), member.id, l.id, l.sellerId) : null;
  const category = found.category && { slug: found.category.slug, name: locale === 'sq' ? found.category.nameSq : found.category.nameEn };
  const facts: [string, React.ReactNode][] = [[t('size'), found.size], [t('wearer'), l.wearer && !found.category?.wearer && tl(`wearer.${l.wearer}`)], [t('condition'), l.condition && tl(`condition.${l.condition}`)], [t('brand'), found.brand], [t('material'), l.material], [t('category'), category?.name],
    [t('colours'), l.colours.length > 0 && <span className="flex flex-wrap justify-end gap-x-4 gap-y-1">{(l.colours as Colour[]).map(c => <span key={c} className="flex items-center gap-2"><ColourDot colour={c} />{tl(`colour.${c}`)}</span>)}</span>], [t('from'), l.city]];
  const others = (items: ListingCardData[]) => items.filter(i => i.id !== l.id && i.status === 'active').slice(0, 5);
  const [profile, alike] = await Promise.all([getProfile(systemDb(), member?.id ?? null, seller.username), category ? search(systemDb(), member?.id ?? null, readSearch({ category: category.slug })) : null]), more = own ? [] : others(profile?.items ?? []), shown = new Set(more.map(i => i.id));
  const sizes = found.attributes.filter(a => l.measurements[a.key]);
  return <div className="grid gap-6">
    {fresh && <section className="grid gap-3 bg-surface px-6 pb-8 text-center shadow-sheet"><ChestOpening label={t('chest')} /><h2 className="text-3xl">{t('published')}</h2><p className="text-muted">{t('publishedText')}</p></section>}
    {category && <nav aria-label={t('category')} className="hidden text-muted lg:block"><Link href="/search" className="underline-offset-4 hover:underline">{t('all')}</Link> / <Link href={{ pathname: '/search', query: { category: category.slug } }} className="underline-offset-4 hover:underline">{category.name}</Link></nav>}
    <div className="grid gap-8 lg:grid-cols-[minmax(0,38rem)_minmax(0,1fr)] lg:gap-16">
      <section aria-label={t('photos')} tabIndex={0} className="-mx-4 flex snap-x content-start self-start snap-mandatory gap-3 overflow-x-auto px-4 pb-5 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-2 lg:content-start lg:gap-4 lg:overflow-visible lg:px-0">
        {photos.map((p, i) => <figure key={p.id} className={`relative w-[86%] shrink-0 snap-center bg-surface p-2.5 shadow-sheet sm:w-[60%] lg:w-auto ${photos.length === 1 ? 'w-full lg:col-span-2' : i === 0 && photos.length % 2 ? 'lg:col-span-2' : ''}`}><Photo path={p.path} width={p.width} height={p.height} preload={i === 0} alt={t('photoAlt', { title: l.title, n: i + 1, total: photos.length })} sizes="(min-width: 1024px) 45vw, 86vw" className="aspect-3/4 w-full object-cover" />{p.showsDefect && <figcaption className="absolute bottom-6 left-0"><Tag>{t('defect')}</Tag></figcaption>}</figure>)}
      </section>
      <div className="grid content-start gap-8 lg:sticky lg:top-6 lg:self-start">
        <div className="grid justify-items-start gap-3">{(l.status === 'reserved' || l.status === 'sold') && <Tag tone="ink">{tl(`status.${l.status}`)}</Tag>}
          <h1 className="text-3xl">{l.title || tl('untitled')}</h1>{l.price !== null && <div className="torn-shade rotate-[-2deg]"><div className="garment-tag kraft px-9 pt-3.5 pb-4 text-center"><Hole /><p className="mt-1.5 font-display text-4xl leading-tight">{formatMoney(lek(l.price), locale)}</p></div></div>}
          {fees && l.status !== 'sold' && l.price !== null && <p className="font-semibold">{t('withFee', { total: formatMoney(lek(l.price + buyerFee(l.price, fees)), locale) })}</p>}
          <p className="font-type">{[found.size, l.condition && tl(`condition.${l.condition}`)].filter(Boolean).join(', ')}</p></div>
        {['draft', 'hidden', 'removed'].includes(l.status) && <Notice tone="info">{t('hiddenNote')}</Notice>}
        {own ? ['draft', 'active', 'hidden'].includes(l.status) && <div><Link href={{ pathname: '/sell/[id]', params: { id: l.id } }} className={buttonClass('secondary')}>{t('edit')}</Link></div> : <DealPanel listingId={l.id} price={l.price ?? 0} minimum={await minPrice(systemDb())} fee={fees} status={l.status} member={!!member} conversationId={deal?.conversationId ?? null} closed={deal?.closed ?? false} bundled={member ? await isBundled(systemDb(), member.id, l.id) : false} seller={seller.username} canBuy={!!courier()} orderId={member ? await runningOrder(systemDb(), member.id, [l.id]) : null} />}
        {sizes.length > 0 && <section><h2 className="mb-3 text-xl">{t('measurements')}</h2><dl className="tape-measure grid grid-cols-3 gap-3 px-3 pt-6 pb-3 shadow-sheet">{sizes.map(a => <div key={a.id} className="flex flex-col-reverse"><dt className="font-type text-sm">{locale === 'sq' ? a.labelSq : a.labelEn}</dt><dd className="font-display text-2xl leading-tight">{t('cm', { n: l.measurements[a.key]! })}</dd></div>)}</dl></section>}
        <p className="max-w-prose break-words whitespace-pre-line">{l.description}</p>
        <section className="bg-surface p-2 shadow-sheet"><div className="border-2 border-dashed border-rust/60 p-4"><h2 className="mb-3 text-xl">{t('details')}</h2><dl className="grid gap-2.5 font-type leading-snug">{facts.filter(f => f[1]).map(([k, v]) => <Leader key={k} name={k}>{v}</Leader>)}</dl></div></section>
        <section className="grain-pink p-5 shadow-sheet"><h2 className="text-lg">{t('seller')}</h2><p className="font-type"><Link href={{ pathname: '/member/[username]', params: { username: seller.username } }} className="block py-1 font-script text-5xl leading-tight break-all text-cherry underline decoration-2 underline-offset-8">{seller.username}</Link></p><p className="font-type text-sm">{t('since', { date: date.dateTime(seller.since, { month: 'long', year: 'numeric' }) })}</p></section>
        {!own && <details className="border-t border-line pt-3"><summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">{tr('open')}</summary>{member ? <ReportForm listingId={l.id} /> : <p className="pt-2"><Link href="/sign-in" className="font-semibold underline underline-offset-4">{tr('signIn')}</Link></p>}</details>}
      </div></div>
    <div className="mt-10 grid gap-14"><ListingRow title={t('more', { username: seller.username })} items={more} /><ListingRow title={t('similar')} items={others(alike?.items ?? []).filter(i => !shown.has(i.id))} /></div></div>;
}
