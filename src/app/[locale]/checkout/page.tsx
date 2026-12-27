import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link, redirect } from '@/i18n/navigation';
import { isUuid } from '@/modules/catalog/domain/listing';
import { requireMember } from '@/modules/identity/access';
import { getProfileName } from '@/modules/identity/application/account';
import { MAX_BUNDLE } from '@/modules/offers/domain/offer';
import { defaultAddress, priceBasket, type Source } from '@/modules/orders/application/checkout';
import { runDue, timing } from '@/modules/orders/application/move';
import { runningOrder } from '@/modules/orders/application/read-orders';
import { Costs } from '@/modules/orders/ui/costs';
import { CheckoutForm } from '@/modules/orders/ui/forms';
import { courier } from '@/modules/shipping';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState, Notice } from '@/shared/ui/feedback';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Checkout'))('title') });
export default async function Page({ searchParams }: { searchParams: Promise<{ item?: string | string[]; offer?: string }> }) {
  const q = await searchParams, member = await requireMember(), db = systemDb(), t = await getTranslations('Checkout'), te = await getTranslations('OrderErrors'), locale = await getLocale(), by = courier();
  const ids = [q.item ?? []].flat(), offerId = typeof q.offer === 'string' ? q.offer : null, back = <Link href="/search" className={buttonClass('secondary')}>{t('back')}</Link>;
  if (![...ids, ...(offerId ? [offerId] : [])].every(isUuid) || (!offerId && !ids.length) || ids.length > MAX_BUNDLE) notFound();
  if (!by) return <EmptyState title={t('unavailable')} text={t('unavailableText')} action={back} />;
  for (const listingId of ids) await runDue(db, { listingId });
  const mine = await runningOrder(db, member.id, ids);
  if (mine) return redirect({ href: { pathname: '/orders/[id]', params: { id: mine } }, locale });
  const source: Source = offerId ? { offerId } : { ids }, address = await defaultAddress(db, member.id), p = await priceBasket(db, by, member.id, source, address?.municipality ?? member.city);
  if ('problem' in p) { if (p.problem === 'not_found') notFound(); return <EmptyState title={te(p.problem)} text={t('elsewhere')} action={back} />; }
  const { basket: b, shipping, fee, total } = p, time = await db.transaction(timing), seller = await getProfileName(db, b.sellerId);
  return <div className="grid gap-8 pt-4"><header className="grid gap-2"><h1 className="text-4xl">{t('title')}</h1><p className="font-type text-lg">{t('from', { username: seller })}</p></header>{by.id === 'mock' && <Notice tone="info">{t('mock')}</Notice>}
    <div className="grid gap-10 lg:grid-cols-[3fr_2fr] lg:grid-rows-[auto_1fr] lg:gap-x-12"><section aria-label={t('items')} className="lg:col-start-2">
      <Costs rows={[...b.items.map((i): [string, number] => [i.title, i.price]), [t('shipping', { min: shipping.minDays, max: shipping.maxDays }), shipping.price], [t('fee'), fee]]} total={[t('total'), total]} /></section>
      <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1"><CheckoutForm source={source} expected={total} total={formatMoney(lek(total), locale)} start={address ?? { municipality: member.city, ...(member.phoneVerified && { phone: member.phone! }) }} /></div>
      <section className="lg:col-start-2"><h2 className="mb-3 text-xl">{t('how')}</h2><ol className="grid list-decimal gap-2 pl-5"><li>{t('step1', { minutes: time.reservationMinutes })}</li><li>{t('step2', { days: time.dispatchDays })}</li><li>{t('step3', { hours: time.disputeHours })}</li></ol></section></div></div>;
}
