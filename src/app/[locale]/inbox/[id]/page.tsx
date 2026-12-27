import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { minPrice } from '@/modules/catalog/application/manage-listing';
import { isUuid } from '@/modules/catalog/domain/listing';
import { Photo } from '@/modules/catalog/ui/photo';
import { requireMember } from '@/modules/identity/access';
import { getConversation } from '@/modules/messaging/application/conversations';
import { BlockForm } from '@/modules/messaging/ui/block-form';
import { ConversationEnd, LiveRefresh } from '@/modules/messaging/ui/live';
import { Composer } from '@/modules/messaging/ui/message-form';
import { dealNews } from '@/modules/offers';
import { OfferAnswer } from '@/modules/offers/ui/offer-answer';
import { OfferTag } from '@/modules/offers/ui/offer-tag';
import { courier } from '@/modules/shipping';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { buttonClass } from '@/shared/ui/button-class';
import { Notice, Tag } from '@/shared/ui/feedback';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Inbox'))('title') });
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, member = await requireMember();
  await dealNews(member.id); // closes offers whose time is over before they are shown
  const c = isUuid(id) ? await getConversation(systemDb(), member.id, id) : null;
  if (!c) notFound();
  const t = await getTranslations('Conversation'), to = await getTranslations('Offer'), tl = await getTranslations('Listing'), f = await getFormatter(), locale = await getLocale(), minimum = await minPrice(systemDb()), last = c.messages.at(-1);
  const day = (d: Date) => f.dateTime(d, { day: 'numeric', month: 'long' }), time = (d: Date) => f.dateTime(d, { hour: '2-digit', minute: '2-digit', hour12: false }), { item } = c;
  return <div className="mx-auto grid max-w-3xl gap-6"><LiveRefresh seconds={8} />
    <div className="grid gap-4"><Link href="/inbox" className="justify-self-start py-2 underline underline-offset-4">{t('back')}</Link><h1 className="text-3xl break-words">{t('with', { username: c.other.username })}</h1>
      {item ? <div className="relative grid grid-cols-[4rem_1fr] items-center gap-4 bg-surface p-3 shadow-sheet"><div className="aspect-3/4 overflow-hidden rounded-photo bg-wash">{item.path && <Photo path={item.path} width={item.width!} height={item.height!} alt="" sizes="64px" className="size-full object-cover" />}</div>
        <div className="grid min-w-0 justify-items-start gap-1"><Link href={{ pathname: '/item/[id]', params: { id: c.listingId } }} className="font-semibold break-words after:absolute after:inset-0 hover:underline">{item.title}</Link>{item.price !== null && <p className="font-display text-xl font-bold">{formatMoney(lek(item.price), locale)}</p>}{item.status !== 'active' && <Tag tone="ink">{tl(`status.${item.status as 'sold'}`)}</Tag>}</div></div> : <Notice tone="info">{t('gone')}</Notice>}</div>
    {c.messages.length >= 200 && <p className="text-sm text-muted">{t('earlier')}</p>}
    <ol aria-label={t('messages')} className="grid gap-3">{c.messages.map((m, i) => { const newDay = i === 0 || day(m.at) !== day(c.messages[i - 1]!.at);
      return <li key={m.id} className={`grid gap-1 ${m.mine ? 'justify-items-end' : 'justify-items-start'}`}>{newDay && <p className="my-3 justify-self-center text-sm font-semibold text-muted">{day(m.at)}</p>}
        {m.offer ? <div className="w-full max-w-md"><OfferTag offer={m.offer} note={m.offer.status === 'open' ? to('until', { date: f.dateTime(m.offer.expiresAt, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }) }) : m.offer.holds ? to('agreed', { date: f.dateTime(m.offer.expiresAt, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }) }) : undefined}>{m.offer.status === 'open' && !c.closed && <OfferAnswer offerId={m.offer.id} mine={m.offer.mine} asking={m.offer.asking} minimum={minimum * Math.max(1, m.offer.items.length)} />}{m.offer.holds && c.buying && !c.closed && m.offer.asking !== null && courier() && <Link href={{ pathname: '/checkout', query: { offer: m.offer.id } }} className={buttonClass()}>{to('order')}</Link>}</OfferTag></div>
          : <p className={`max-w-[85%] px-4 py-2.5 break-words whitespace-pre-line sm:max-w-[70%] ${m.mine ? 'rounded-control rounded-tr-[14px] bg-ink text-surface' : 'rounded-control rounded-tl-[14px] bg-saffron'}`}><span className="sr-only">{m.mine ? t('you') : c.other.username}: </span>{m.body}</p>}
        {m.flagged && !m.mine && <p className="max-w-[85%] text-sm font-medium text-cherry sm:max-w-[70%]">{t('flagged')}</p>}<time dateTime={m.at.toISOString()} className="font-type text-sm text-muted">{time(m.at)}</time></li>; })}</ol>
    {last && <ConversationEnd conversationId={c.id} lastId={last.id} unread={c.messages.some(m => m.unread)} />}
    {c.closed ? <Notice tone="info">{t(c.blockedByMe ? 'blockedByMe' : 'closed')}</Notice> : <div className="sticky bottom-16 z-[5] -mx-4 border-t border-line bg-paper px-4 py-3 sm:mx-0 sm:px-0 lg:bottom-0"><Composer conversationId={c.id} /></div>}
    <BlockForm userId={c.other.id} username={c.other.username} blocked={c.blockedByMe} /></div>;
}
