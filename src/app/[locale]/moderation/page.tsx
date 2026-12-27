import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Photo } from '@/modules/catalog/ui/photo';
import { isStaff, requireMember } from '@/modules/identity/access';
import { moderationQueue } from '@/modules/moderation/application/moderation';
import { DecisionForm, RestoreForm } from '@/modules/moderation/ui/forms';
import { Link } from '@/i18n/navigation';
import { systemDb } from '@/shared/db/server';
import { EmptyState } from '@/shared/ui/feedback';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Moderation'))('title') });
const Thumb = ({ path }: { path: string | null }) => <div className="w-24 shrink-0 self-start overflow-hidden rounded-photo bg-line">{path && <Photo path={path} width={900} height={1200} alt="" sizes="96px" className="aspect-3/4 w-full object-cover" />}</div>;
export default async function Page() {
  const member = await requireMember();
  if (!isStaff(member)) notFound();
  const t = await getTranslations('Moderation'), tr = await getTranslations('Report'), q = await moderationQueue(systemDb(), member.id);
  return <div className="mx-auto grid max-w-4xl gap-10 pt-4"><header><h1 className="text-4xl">{t('title')}</h1><p className="mt-2 text-muted">{t('text')}</p></header>
    {q.reported.length ? <section><h2 className="mb-4 text-2xl">{t('reported')}</h2><ul className="grid gap-4">{q.reported.map(l => <li key={l.id} className="flex flex-wrap gap-4 rounded-photo bg-surface p-4 sm:flex-nowrap"><Thumb path={l.photo} /><div className="grid min-w-0 grow basis-40 content-start gap-1"><h3 className="font-sans text-lg font-semibold tracking-normal">{['active', 'reserved', 'sold'].includes(l.status) ? <Link href={{ pathname: '/item/[id]', params: { id: l.id } }} className="underline underline-offset-4">{l.title}</Link> : l.title}</h3><p className="text-sm text-muted">{t('by', { seller: l.seller })}</p><p className="mt-1 font-semibold">{t('reports', { n: l.reports.length })}</p><ul className="list-disc pl-5">{l.reports.map((r, i) => <li key={i} className="break-words">{tr(`reasons.${r.reason}`)}{r.details && `: ${r.details}`}</li>)}</ul></div><div className="w-full shrink-0 sm:w-72"><DecisionForm listingId={l.id} suggested={l.reports[0]!.reason} /></div></li>)}</ul></section> : <EmptyState title={t('none')} text={t('noneText')} />}
    {q.removed.length > 0 && <section><h2 className="text-2xl">{t('removedList')}</h2><p className="mt-1 mb-4 text-muted">{t('restoreHint')}</p><ul className="grid gap-4">{q.removed.map(l => <li key={l.id} className="flex gap-4"><Thumb path={l.photo} /><div className="grid min-w-0 content-start justify-items-start gap-2"><h3 className="font-sans text-lg font-semibold tracking-normal">{l.title}</h3><p className="text-sm text-muted">{t('by', { seller: l.seller })}</p><RestoreForm listingId={l.id} /></div></li>)}</ul></section>}</div>;
}
