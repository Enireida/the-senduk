import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Link } from '@/i18n/navigation';
import { getProfile } from '@/modules/catalog/application/read-listings';
import { ListingCard } from '@/modules/catalog/ui/listing-card';
import { currentUser } from '@/modules/identity';
import { hasBlocked } from '@/modules/messaging/application/conversations';
import { BlockForm } from '@/modules/messaging/ui/block-form';
import { systemDb } from '@/shared/db/server';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState } from '@/shared/ui/feedback';

type Props = { params: Promise<{ username: string }> };
const load = cache(async (username: string) => getProfile(systemDb(), null, username));
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ title: (await load((await params).username))?.username });
export default async function Page({ params }: Props) {
  const p = await load((await params).username), t = await getTranslations('Profile'), date = await getFormatter();
  if (!p) notFound();
  const { member } = await currentUser(), own = member?.id === p.id, blocked = !!member && !own && (await hasBlocked(systemDb(), member.id, p.id));
  return <div className="grid gap-8 pt-4"><header className="grid justify-items-start gap-2"><h1 className="text-4xl break-all">{p.username}</h1><p className="text-muted">{p.city}. {t('since', { date: date.dateTime(p.since, { month: 'long', year: 'numeric' }) })}</p>{p.bio && <p className="max-w-prose break-words">{p.bio}</p>}{own && <Link href="/account" className={buttonClass('secondary')}>{t('edit')}</Link>}
    {!own && !blocked && p.items.filter(i => i.status === 'active').length > 1 && <Link href={{ pathname: '/bundle/[username]', params: { username: p.username } }} className={buttonClass('secondary')}>{t('bundle')}</Link>}
    {member && !own && <BlockForm userId={p.id} username={p.username} blocked={blocked} />}</header>
    {p.items.length ? <section><h2 className="mb-4 text-2xl">{t('items')}</h2><div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">{p.items.map(l => <ListingCard key={l.id} listing={l} />)}</div></section> : <EmptyState title={t('empty')} text={t('emptyText', { username: p.username })} />}</div>;
}
