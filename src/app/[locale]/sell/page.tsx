import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { myListings } from '@/modules/catalog/application/read-listings';
import { deleteDraftAction, hideListingAction, startListingAction } from '@/modules/catalog/ui/actions';
import { Photo } from '@/modules/catalog/ui/photo';
import { currentUser } from '@/modules/identity';
import { requireMember } from '@/modules/identity/access';
import { removalReason } from '@/modules/moderation/application/moderation';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { Button } from '@/shared/ui/button';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState } from '@/shared/ui/feedback';
import { Narrow } from '@/shared/ui/narrow';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Sell'))('metaTitle') });
export default async function Page() {
  const t = await getTranslations('Sell'), ta = await getTranslations('Auth');
  if (!(await currentUser()).identity) return <Narrow title={t('visitorTitle')} text={t('visitorText')} photo="varese"><Link href="/sign-up" className={buttonClass('primary', true)}>{ta('signUp')}</Link><p>{ta('haveAccount')} <Link href="/sign-in" className="font-semibold underline underline-offset-4">{ta('signIn')}</Link></p><p><Link href="/how-it-works" className="font-semibold underline underline-offset-4">{t('howLink')}</Link></p></Narrow>;
  const member = await requireMember(), tl = await getTranslations('Listing'), tr = await getTranslations('Report'), locale = await getLocale();
  const items = await myListings(systemDb(), member.id), why = new Map(await Promise.all(items.filter(i => i.status === 'removed').map(async i => [i.id, await removalReason(systemDb(), member.id, i.id)] as const)));
  const start = <form action={startListingAction}><Button type="submit">{t('start')}</Button></form>;
  if (!items.length) return <EmptyState title={t('empty')} text={t('emptyText')} action={start} />;
  return <div className="mx-auto grid max-w-3xl gap-8 pt-4"><div className="flex flex-wrap items-end justify-between gap-5"><div><h1 className="text-4xl">{t('title')}</h1><p className="mt-2 max-w-md text-muted">{t('text')}</p></div>{start}</div>
    <ul className="grid gap-3">{items.map(l => { const reason = why.get(l.id), href = { pathname: '/item/[id]', params: { id: l.id } } as const;
      return <li key={l.id} className="flex gap-4 bg-surface p-3 shadow-sheet"><div className="w-20 shrink-0 self-start overflow-hidden rounded-photo bg-wash sm:w-24">{l.photo ? <Photo {...l.photo} alt="" sizes="96px" className="aspect-3/4 w-full object-cover" /> : <div className="aspect-3/4" />}</div>
        <div className="min-w-0 grow"><h2 className="truncate font-sans text-base font-semibold tracking-normal">{l.status === 'draft' ? l.title || tl('untitled') : <Link href={href} className="hover:underline">{l.title}</Link>}</h2>
          <p className="font-type text-sm text-muted">{[tl(`status.${l.status}`), l.price !== null && formatMoney(lek(l.price), locale)].filter(Boolean).join(', ')}</p>
          {reason && <p className="mt-1 font-semibold text-cherry">{t('removedBecause', { reason: tr(`reasons.${reason}`).toLowerCase() })}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {['draft', 'active', 'hidden'].includes(l.status) && <Link href={{ pathname: '/sell/[id]', params: { id: l.id } }} className={buttonClass('secondary')}>{t('edit')}</Link>}
            {l.status === 'active' && <form action={hideListingAction.bind(null, l.id)}><Button type="submit" look="quiet">{t('hide')}</Button></form>}
            {l.status === 'draft' && <details className="basis-full"><summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">{t('deleteDraft')}</summary><form action={deleteDraftAction.bind(null, l.id)} className="grid justify-items-start gap-3 pt-2"><p>{t('deleteAsk')}</p><Button type="submit">{t('deleteDraft')}</Button></form></details>}
          </div></div></li>; })}</ul></div>;
}
