import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireMember } from '@/modules/identity/access';
import { InboxTabs } from '@/modules/messaging/ui/inbox-tabs';
import { listNotifications, notificationTypes, type NotificationType } from '@/modules/notifications/application/notifications';
import { readAllAction } from '@/modules/notifications/ui/actions';
import { dealNews } from '@/modules/offers';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { Button } from '@/shared/ui/button';
import { EmptyState, Tag } from '@/shared/ui/feedback';
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Notifications'))('title') });
export default async function Page() {
  const member = await requireMember(), t = await getTranslations('Notifications'), ti = await getTranslations('Inbox'), f = await getFormatter(), locale = await getLocale(), news = await dealNews(member.id);
  const rows = (await listNotifications(systemDb(), member.id)).filter(n => notificationTypes.includes(n.type as NotificationType));
  return <div className="mx-auto grid max-w-3xl gap-6 pt-4"><h1 className="text-4xl">{ti('title')}</h1><InboxTabs on="notifications" news={news} />
    {news.notifications > 0 && <form action={readAllAction}><Button type="submit" look="secondary">{t('markRead')}</Button></form>}
    {rows.length ? <ul className={news.notifications ? 'border-t border-line' : '-mt-6'}>{rows.map(n => { const d = n.data, text = t(n.type as NotificationType, { username: d.username ?? '', title: d.title ?? '', amount: d.amount ? formatMoney(lek(Number(d.amount)), locale) : '' }), look = 'after:absolute after:inset-0 hover:underline';
      return <li key={n.id} className="relative grid justify-items-start gap-1 border-b border-line py-4">{!n.readAt && <Tag>{t('new')}</Tag>}<p className={`max-w-prose min-w-0 break-words ${n.readAt ? '' : 'font-semibold'}`}>{d.orderId ? <Link href={{ pathname: '/orders/[id]', params: { id: d.orderId } }} className={look}>{text}</Link> : d.conversationId ? <Link href={{ pathname: '/inbox/[id]', params: { id: d.conversationId } }} className={look}>{text}</Link> : <Link href="/sell" className={look}>{text}</Link>}</p>
        <time dateTime={n.createdAt.toISOString()} className="text-sm text-muted">{f.dateTime(n.createdAt, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false })}</time></li>; })}</ul> : <EmptyState title={t('empty')} text={t('emptyText')} />}</div>;
}
