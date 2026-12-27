import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Link } from '@/i18n/navigation';
import { getProfile } from '@/modules/catalog/application/read-listings';
import { Rack } from '@/modules/catalog/ui/rack';
import { currentUser } from '@/modules/identity';
import { hasBlocked } from '@/modules/messaging/application/conversations';
import { BlockForm } from '@/modules/messaging/ui/block-form';
import { systemDb } from '@/shared/db/server';
import { Stars } from '@/shared/ui/brand-marks';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState } from '@/shared/ui/feedback';

type Props = { params: Promise<{ username: string }> };
const load = cache(async (username: string) => getProfile(systemDb(), null, username));
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await load((await params).username))?.username });
export default async function Page({ params }: Props) {
  const p = await load((await params).username), t = await getTranslations('Profile'), date = await getFormatter();
  if (!p) notFound();
  const { member } = await currentUser(), own = member?.id === p.id, blocked = !!member && !own && (await hasBlocked(systemDb(), member.id, p.id));
  return <div className="grid gap-10"><header className="bleed grain-pink -mt-6 lg:-mt-10"><div className="relative mx-auto grid max-w-7xl justify-items-start gap-2 px-4 py-9 sm:px-6 lg:px-8"><Stars on="band" /><h1 className="origin-bottom-left rotate-[-3deg] pr-[.2em] font-script text-[clamp(3.75rem,11vw,8.5rem)] leading-[1.1] break-all">{p.username}</h1><p className="font-type text-lg">{p.city}. {t('since', { date: date.dateTime(p.since, { month: 'long', year: 'numeric' }) })}</p>{p.bio && <p className="max-w-prose break-words">{p.bio}</p>}{own && <Link href="/account" className={buttonClass('secondary')}>{t('edit')}</Link>}
    {!own && !blocked && p.items.filter(i => i.status === 'active').length > 1 && <div className="grid justify-items-start gap-2"><Link href={{ pathname: '/bundle/[username]', params: { username: p.username } }} className={buttonClass()}>{t('bundle')}</Link><p>{t('bundleText')}</p></div>}
    {member && !own && <BlockForm userId={p.id} username={p.username} blocked={blocked} />}</div></header>
    {p.items.length ? <section><h2 className="mb-6 text-3xl">{t('items')}</h2><Rack items={p.items} /></section> : <EmptyState title={t('empty')} text={t('emptyText', { username: p.username })} />}</div>;
}
