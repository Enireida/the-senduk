import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { isUuid } from '@/modules/catalog/domain/listing';
import { requireMember } from '@/modules/identity/access';
import { maskPhone } from '@/modules/identity/domain/phone';
import { MockSmsNote } from '@/modules/identity/ui/mock-sms-note';
import { LiveRefresh } from '@/modules/messaging/ui/live';
import { dealNews } from '@/modules/offers';
import { defaultAddress } from '@/modules/orders/application/checkout';
import { getOrder } from '@/modules/orders/application/read-orders';
import { Costs } from '@/modules/orders/ui/costs';
import { CancelForm, CodeForm, PrepareForm, ReceivedForm } from '@/modules/orders/ui/forms';
import { OrderPhotos } from '@/modules/orders/ui/order-photos';
import { courier } from '@/modules/shipping';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { ChestOpening } from '@/shared/ui/brand-marks';
import { Notice } from '@/shared/ui/feedback';
import { Card, Envelope, GarmentTag } from '@/shared/ui/sheet';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Order'))('list') });
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, member = await requireMember();
  await dealNews(member.id); // moves orders whose time is over before one is shown
  const o = isUuid(id) ? await getOrder(systemDb(), member.id, id) : null;
  if (!o) notFound();
  const t = await getTranslations('Order'), tc = await getTranslations('Checkout'), f = await getFormatter(), locale = await getLocale(), money = (n: number) => formatMoney(lek(n), locale), side = o.buying ? 'buyer' : 'seller', other = o.buying ? o.seller : o.buyer;
  const when = (d: Date) => f.dateTime(d, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }), text = { date: o.deadlineAt ? when(o.deadlineAt) : '', time: o.deadlineAt ? f.dateTime(o.deadlineAt, { hour: '2-digit', minute: '2-digit', hour12: false }) : '', total: money(o.total) };
  const key = (o.status === 'AWAITING_PAYMENT' || o.status === 'DISPUTED' || o.status === 'REFUNDED' || o.status === 'DRAFT' ? 'other' : o.status), a = o.address, early = ['AWAITING_CONFIRMATION', 'CONFIRMED', 'READY_TO_SHIP'].includes(o.status);
  const now = side === 'buyer' ? t(`buyer.${key}`, text) : t(`seller.${key === 'AWAITING_CONFIRMATION' || key === 'EXPIRED' ? 'other' : key}`, text);
  return <div className="grid gap-8 pt-2"><LiveRefresh seconds={20} /><div className="grid gap-3"><Link href={{ pathname: '/orders', query: o.buying ? {} : { side: 'selling' } }} className="justify-self-start py-2 underline underline-offset-4">{t('list')}</Link>
    {courier()?.id === 'mock' && <Notice tone="info">{tc('mock')}</Notice>}{o.status === 'COMPLETED' && o.buying && <div className="justify-self-start"><ChestOpening label={t('done')} /></div>}<p className="font-type text-lg">{t('title', { number: o.number })}</p><h1 className="text-4xl">{t(`status.${o.status}`)}</h1><p className="max-w-prose text-lg">{now}</p></div>
    <div className="grid gap-10 lg:grid-cols-[3fr_2fr] lg:gap-16"><div className="grid content-start gap-8">
      {o.buying && o.status === 'AWAITING_CONFIRMATION' && a && <><MockSmsNote /><CodeForm orderId={o.id} phone={maskPhone(a.phone)} /></>}
      {o.buying && o.status === 'DELIVERED' && <ReceivedForm orderId={o.id} />}
      {!o.buying && o.status === 'CONFIRMED' && <PrepareForm orderId={o.id} start={(await defaultAddress(systemDb(), member.id)) ?? { municipality: member.city, ...(member.phoneVerified && { phone: member.phone! }) }} />}
      {o.trackingCode && !['COMPLETED', 'CANCELLED'].includes(o.status) && <GarmentTag><section><h2 className="mb-1 text-xl">{t('tracking')}</h2><p className="font-type text-2xl break-all">{o.trackingCode}</p></section></GarmentTag>}
      {!o.buying && o.payout && <Notice tone={o.payout.status === 'paid' ? 'success' : 'info'}>{o.payout.status === 'paid' ? t('payout.paid', { amount: money(o.payout.amount) }) : t('payout.pending')}</Notice>}
      <Card><section><h2 className="mb-4 text-xl">{t('history')}</h2><ol className="grid border-l-2 border-line">{o.events.map((e, i) => <li key={e.id} className="relative pb-4 pl-5 last:pb-0"><span aria-hidden="true" className={`absolute top-1.5 -left-[7px] size-3 rounded-full ${i === o.events.length - 1 ? 'bg-cherry' : 'bg-control'}`} /><p className="font-semibold">{t(`status.${e.status}`)}</p><p className="font-type text-sm text-muted">{when(e.at)}{e.reason && `. ${t(`reason.${e.reason as 'other'}`)}`}</p></li>)}</ol></section></Card>
      {early && <CancelForm orderId={o.id} side={side} />}</div>
      <aside className="grid content-start gap-8"><section><h2 className="mb-3 text-xl">{t('items')}</h2><ul className="grid gap-3">{o.items.map(i => <li key={i.id} className="flex items-center gap-4"><OrderPhotos items={[i]} />{i.public ? <Link href={{ pathname: '/item/[id]', params: { id: i.id } }} className="min-w-0 font-semibold break-words underline underline-offset-4">{i.title}</Link> : <span className="min-w-0 font-semibold break-words">{i.title}</span>}</li>)}</ul>
        <p className="mt-4"><Link href={{ pathname: '/member/[username]', params: { username: other.username } }} className="underline underline-offset-4">{o.buying ? t('with.buying', { username: other.username }) : t('with.selling', { username: other.username, city: other.city })}</Link></p></section>
        <section><h2 className="mb-3 text-xl">{t('costs')}</h2>{o.buying ? <Costs rows={[...o.items.map((i): [string, number] => [i.title, i.price]), [t('shipping'), o.shippingTotal], [tc('fee'), o.buyerFee]]} total={[tc('total'), o.total]} /> : <Costs rows={o.items.map(i => [i.title, i.price])} total={[t('youGet'), o.itemsTotal - o.sellerCommission]} />}</section>
        {a && <Envelope><section><h2 className="mb-2 text-xl">{t('deliverTo')}</h2><address className="font-type not-italic">{a.fullName}<br />{[a.street, a.landmark].filter(Boolean).join(', ')}<br />{[a.locality !== a.municipality && a.locality, a.municipality].filter(Boolean).join(', ')}<br />{maskPhone(a.phone)}</address></section></Envelope>}</aside></div></div>;
}
