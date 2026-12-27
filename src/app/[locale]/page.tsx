import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { latestListings } from '@/modules/catalog/application/latest-listings';
import { ListingCard } from '@/modules/catalog/ui/listing-card';
import { currentUser } from '@/modules/identity';
import { systemDb } from '@/shared/db/server';
import { WovenBand } from '@/shared/ui/brand-marks';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState } from '@/shared/ui/feedback';

export default async function Home() {
  const t = await getTranslations('Home'), { identity } = await currentUser(), items = await latestListings(systemDb(), identity?.id ?? null, 18);
  return <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
    <section className="col-span-2 flex flex-col self-start overflow-hidden rounded-photo bg-brand text-on-brand md:self-stretch">
      <div className="flex grow flex-col items-start justify-center gap-5 p-6 lg:p-10"><h1 className="max-w-[11ch] text-[clamp(2.6rem,5vw,4.25rem)] font-extrabold">{t('title')}</h1><p className="max-w-[38ch] text-lg">{t('text')}</p><Link href="/sell" className={buttonClass('accent')}>{t('cta')}</Link></div><WovenBand className="h-8" />
    </section>
    <h2 className="col-span-2 -mb-3 text-2xl md:sr-only">{t('latest')}</h2>
    {items.length ? items.map((l, i) => <ListingCard key={l.id} listing={l} priority={i < 2} />) : <div className="col-span-2"><EmptyState title={t('emptyTitle')} text={t('emptyText')} /></div>}
  </div>;
}
