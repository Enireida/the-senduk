import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Photo } from '@/modules/catalog/ui/photo';
import { requireMember } from '@/modules/identity/access';
import { listConversations } from '@/modules/messaging/application/conversations';
import { InboxTabs } from '@/modules/messaging/ui/inbox-tabs';
import { LiveRefresh } from '@/modules/messaging/ui/live';
import { dealNews } from '@/modules/offers';
import { systemDb } from '@/shared/db/server';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState } from '@/shared/ui/feedback';
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Inbox'))('title') });
export default async function Page() {
  const member = await requireMember(), t = await getTranslations('Inbox'), f = await getFormatter(), news = await dealNews(member.id), rows = await listConversations(systemDb(), member.id), now = new Date();
  const when = (d: Date) => (now.getTime() - d.getTime() < 20 * 3600_000 ? f.dateTime(d, { hour: '2-digit', minute: '2-digit', hour12: false }) : f.dateTime(d, { day: 'numeric', month: 'short' }));
  return <div className="mx-auto grid max-w-3xl gap-6 pt-4"><LiveRefresh seconds={20} /><h1 className="text-4xl">{t('title')}</h1><InboxTabs on="messages" news={news} />
    {rows.length ? <ul className="grid gap-3">{rows.map(r => <li key={r.id} className="relative grid grid-cols-[3.5rem_1fr_auto] items-center gap-4 bg-surface p-2.5 pr-4 shadow-sheet">
      <div className="aspect-3/4 overflow-hidden rounded-photo bg-wash">{r.item?.path && <Photo path={r.item.path} width={r.item.width!} height={r.item.height!} alt="" sizes="56px" className="size-full object-cover" />}</div>
      <div className="min-w-0"><h2 className="truncate font-display text-lg"><Link href={{ pathname: '/inbox/[id]', params: { id: r.id } }} className="after:absolute after:inset-0 hover:underline">{r.username}</Link></h2><p className="truncate text-sm text-muted">{r.item?.title ?? t('gone')}</p>
        <p className={`mt-1 truncate font-type ${r.unread ? 'font-semibold' : ''}`}>{r.last && (r.last.mine ? t('you', { text: r.last.kind === 'offer' ? t('offer') : r.last.body }) : r.last.kind === 'offer' ? t('offer') : r.last.body)}</p></div>
      <div className="grid content-start justify-items-end gap-2 text-sm"><time dateTime={r.at.toISOString()} className="text-muted">{when(r.at)}</time>{r.unread > 0 && <span className="rounded-full bg-cherry px-2.5 py-0.5 font-semibold text-on-cherry">{t('unread', { n: r.unread })}</span>}</div></li>)}</ul>
      : <EmptyState title={t('empty')} text={t('emptyText')} action={<Link href="/search" className={buttonClass('secondary')}>{t('search')}</Link>} />}</div>;
}
