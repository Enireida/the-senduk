import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Link } from '@/i18n/navigation';
import { getListing } from '@/modules/catalog/application/read-listings';
import { type Colour, isUuid } from '@/modules/catalog/domain/listing';
import { ColourDot } from '@/modules/catalog/ui/colour-dot';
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
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { ChestOpening } from '@/shared/ui/brand-marks';
import { buttonClass } from '@/shared/ui/button-class';
import { Notice, Tag } from '@/shared/ui/feedback';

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
  const { l, seller, photos, own } = found, { member } = await currentUser(), fresh = own && l.status === 'active' && (await searchParams).new === '1', cityLine = l.city ?? '';
  const deal = member && !own ? await dealState(systemDb(), member.id, l.id, l.sellerId) : null;
  const facts: [string, React.ReactNode][] = [[t('size'), found.size], [t('condition'), l.condition && tl(`condition.${l.condition}`)], [t('brand'), found.brand], [t('material'), l.material], [t('category'), found.category && (locale === 'sq' ? found.category.nameSq : found.category.nameEn)],
    [t('colours'), l.colours.length > 0 && <span className="flex flex-wrap gap-x-4 gap-y-1">{(l.colours as Colour[]).map(c => <span key={c} className="flex items-center gap-2"><ColourDot colour={c} />{tl(`colour.${c}`)}</span>)}</span>], [t('from'), cityLine]];
  const sizes = found.attributes.filter(a => l.measurements[a.key]);
  return <div className="grid gap-8">
    {fresh && <section className="grid gap-3 rounded-photo bg-surface px-6 pb-8 text-center"><ChestOpening label={t('chest')} /><h2 className="text-3xl">{t('published')}</h2><p className="text-muted">{t('publishedText')}</p></section>}
    <div className="grid gap-8 lg:grid-cols-[3fr_2fr] lg:gap-12">
      <section aria-label={t('photos')} tabIndex={0} className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-2 lg:content-start lg:gap-3 lg:overflow-visible lg:px-0">
        {photos.map((p, i) => <figure key={p.id} className={`relative w-[86%] shrink-0 snap-center overflow-hidden rounded-photo bg-line sm:w-[60%] lg:w-auto ${photos.length === 1 ? 'w-full lg:col-span-2' : i === 0 && photos.length % 2 ? 'lg:col-span-2' : ''}`}><Photo path={p.path} width={p.width} height={p.height} preload={i === 0} alt={t('photoAlt', { title: l.title, n: i + 1, total: photos.length })} sizes="(min-width: 1024px) 45vw, 86vw" className="aspect-3/4 size-full object-cover" />{p.showsDefect && <figcaption className="absolute bottom-3 left-0"><Tag>{t('defect')}</Tag></figcaption>}</figure>)}
      </section>
      <div className="grid content-start gap-8 lg:sticky lg:top-6 lg:self-start">
        <div className="grid justify-items-start gap-3">{(l.status === 'reserved' || l.status === 'sold') && <Tag tone="ink">{tl(`status.${l.status}`)}</Tag>}
          <h1 className="text-3xl lg:text-4xl">{l.title || tl('untitled')}</h1>{l.price !== null && <p className="font-display text-3xl font-extrabold">{formatMoney(lek(l.price), locale)}</p>}
          <p className="text-muted">{[found.size, l.condition && tl(`condition.${l.condition}`), cityLine].filter(Boolean).join(', ')}</p></div>
        {['draft', 'hidden', 'removed'].includes(l.status) && <Notice tone="info">{t('hiddenNote')}</Notice>}
        {own ? ['draft', 'active', 'hidden'].includes(l.status) && <div><Link href={{ pathname: '/sell/[id]', params: { id: l.id } }} className={buttonClass('secondary')}>{t('edit')}</Link></div> : <DealPanel listingId={l.id} price={l.price ?? 0} minimum={await minPrice(systemDb())} fee={await feeRules(systemDb())} status={l.status} member={!!member} conversationId={deal?.conversationId ?? null} closed={deal?.closed ?? false} bundled={member ? await isBundled(systemDb(), member.id, l.id) : false} seller={seller.username} canBuy={!!courier()} orderId={member ? await runningOrder(systemDb(), member.id, [l.id]) : null} />}
        {sizes.length > 0 && <section><h2 className="mb-3 text-xl">{t('measurements')}</h2><dl className="grid grid-cols-3 gap-3">{sizes.map(a => <div key={a.id} className="flex flex-col-reverse bg-surface p-3"><dt className="text-sm text-muted">{locale === 'sq' ? a.labelSq : a.labelEn}</dt><dd className="font-display text-xl font-bold">{t('cm', { n: l.measurements[a.key]! })}</dd></div>)}</dl></section>}
        <p className="max-w-prose break-words whitespace-pre-line">{l.description}</p>
        <section><h2 className="mb-2 text-xl">{t('details')}</h2><dl>{facts.filter(f => f[1]).map(([k, v]) => <div key={k} className="grid grid-cols-[9rem_1fr] gap-3 border-t border-line py-2.5"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl></section>
        <section className="border-t border-line pt-5"><h2 className="mb-2 text-xl">{t('seller')}</h2><p><Link href={{ pathname: '/member/[username]', params: { username: seller.username } }} className="font-semibold underline underline-offset-4">{seller.username}</Link>, {seller.city}</p><p className="text-sm text-muted">{t('since', { date: date.dateTime(seller.since, { month: 'long', year: 'numeric' }) })}</p></section>
        {!own && <details className="border-t border-line pt-3"><summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">{tr('open')}</summary>{member ? <ReportForm listingId={l.id} /> : <p className="pt-2"><Link href="/sign-in" className="font-semibold underline underline-offset-4">{tr('signIn')}</Link></p>}</details>}
      </div></div></div>;
}
