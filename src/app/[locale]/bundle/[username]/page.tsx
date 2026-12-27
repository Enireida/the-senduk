import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { minPrice } from '@/modules/catalog/application/manage-listing';
import type { ListingCardData } from '@/modules/catalog/application/read-listings';
import { ListingCard } from '@/modules/catalog/ui/listing-card';
import { requireMember } from '@/modules/identity/access';
import { feeRules, getBundle } from '@/modules/offers/application/bundles';
import { MAX_BUNDLE } from '@/modules/offers/domain/offer';
import { BundleButton } from '@/modules/offers/ui/bundle-button';
import { BundleOffer } from '@/modules/offers/ui/bundle-offer';
import { courier } from '@/modules/shipping';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { buttonClass } from '@/shared/ui/button-class';
import { Notice } from '@/shared/ui/feedback';
type Props = { params: Promise<{ username: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await getTranslations('Bundle'))('title', { username: (await params).username }) });
export default async function Page({ params }: Props) {
  const member = await requireMember(), db = systemDb(), b = await getBundle(db, member.id, (await params).username), t = await getTranslations('Bundle'), to = await getTranslations('Offer'), locale = await getLocale();
  if (!b) notFound();
  const total = b.items.reduce((sum, i) => sum + (i.price ?? 0), 0), minimum = (await minPrice(db)) * b.items.length;
  const grid = (items: ListingCardData[], on: boolean) => <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3">{items.map(l => <li key={l.id} className="grid content-between gap-3"><ListingCard listing={l} /><BundleButton listingId={l.id} on={on} label={t(on ? 'removeItem' : 'addItem', { title: l.title })}>{t(on ? 'remove' : 'add')}</BundleButton></li>)}</ul>;
  return <div className="grid gap-10 pt-4"><header className="grid justify-items-start gap-2"><h1 className="text-4xl break-words">{t('title', { username: b.seller.username })}</h1><p className="max-w-prose text-muted">{t('intro')} {t('max', { n: MAX_BUNDLE })}</p><Link href={{ pathname: '/member/[username]', params: { username: b.seller.username } }} className="py-2 font-semibold underline underline-offset-4">{b.seller.username}</Link></header>
    {b.closed ? <Notice tone="info">{to('closed')}</Notice> : <div className="grid gap-10 lg:grid-cols-[3fr_2fr] lg:gap-16">
      <section className="grid content-start gap-4"><h2 className="text-2xl">{t('chosen')}</h2>{b.items.length ? grid(b.items, true) : <p className="text-muted">{t('none')}</p>}</section>
      <section aria-label={to('make')} className="grid content-start gap-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">{b.items.length > 0 && <p className="font-display text-3xl font-extrabold">{t('total', { total: formatMoney(lek(total), locale) })}</p>}{b.items.length > 1 ? <>{courier() && <div className="grid gap-2"><Link href={{ pathname: '/checkout', query: { item: b.items.map(i => i.id) } }} className={buttonClass('primary', true)}>{t('buy')}</Link><p className="text-sm text-muted">{to('payOnDelivery')}</p></div>}<h2 className="text-xl">{t('orOffer')}</h2><BundleOffer ids={b.items.map(i => i.id)} asking={total} minimum={minimum} fee={await feeRules(db)} /></> : b.items.length === 1 && <p>{t('needMore')}</p>}</section>
      <section className="grid content-start gap-4"><h2 className="text-2xl">{t('others')}</h2>{b.others.length ? grid(b.others, false) : <p className="text-muted">{t('noItems')}</p>}</section></div>}</div>;
}
