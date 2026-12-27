import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireMember } from '@/modules/identity/access';
import { dealNews } from '@/modules/offers';
import { listOrders } from '@/modules/orders/application/read-orders';
import { OrderPhotos } from '@/modules/orders/ui/order-photos';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState } from '@/shared/ui/feedback';
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Order'))('list') });
export default async function Page({ searchParams }: { searchParams: Promise<{ side?: string }> }) {
  const member = await requireMember(), t = await getTranslations('Order'), f = await getFormatter(), locale = await getLocale(), side = (await searchParams).side === 'selling' ? 'selling' : 'buying';
  await dealNews(member.id); // moves orders whose time is over
  const rows = await listOrders(systemDb(), member.id, side);
  return <div className="mx-auto grid max-w-3xl gap-6 pt-4"><h1 className="text-4xl">{t('list')}</h1>
    <nav aria-label={t('list')} className="flex gap-6 border-b-2 border-line">{(['buying', 'selling'] as const).map(s => <Link key={s} href={{ pathname: '/orders', query: s === 'selling' ? { side: s } : {} }} aria-current={s === side ? 'page' : undefined} className={`-mb-px inline-flex min-h-12 items-center border-b-3 font-semibold ${s === side ? 'border-cherry' : 'border-transparent text-muted'}`}>{t(s)}</Link>)}</nav>
    {rows.length ? <ul className="grid gap-3">{rows.map(o => <li key={o.id} className="relative flex items-center gap-4 bg-surface p-2.5 pr-4 shadow-sheet"><OrderPhotos items={o.items} /><div className="grid min-w-0 grow content-start gap-0.5"><h2 className="font-sans text-base font-semibold break-words"><Link href={{ pathname: '/orders/[id]', params: { id: o.id } }} className="after:absolute after:inset-0 hover:underline">{o.items.map(i => i.title).join(', ')}</Link></h2><p className="font-type text-sm text-muted">{o.username}, {f.dateTime(o.createdAt, { day: 'numeric', month: 'long' })}</p><p className="font-type">{t(`status.${o.status}`)}</p></div><p className="shrink-0 font-display font-bold">{formatMoney(lek(side === 'buying' ? o.total : o.itemsTotal), locale)}</p></li>)}</ul>
      : side === 'buying' ? <EmptyState title={t('emptyBuying')} text={t('emptyBuyingText')} action={<Link href="/search" className={buttonClass('secondary')}>{t('search')}</Link>} /> : <EmptyState title={t('emptySelling')} text={t('emptySellingText')} action={<Link href="/sell" className={buttonClass('secondary')}>{t('sell')}</Link>} />}</div>;
}
