import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { minPrice } from '@/modules/catalog/application/manage-listing';
import { formOptions, getListing } from '@/modules/catalog/application/read-listings';
import { type Colour, isUuid } from '@/modules/catalog/domain/listing';
import { ListingForm } from '@/modules/catalog/ui/listing-form';
import { requireMember } from '@/modules/identity/access';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Sell'))('metaTitle') });
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, member = await requireMember(), t = await getTranslations('Sell'), locale = await getLocale(), db = systemDb();
  const found = isUuid(id) ? await getListing(db, member.id, id) : null;
  if (!found?.own || !['draft', 'active', 'hidden'].includes(found.l.status)) notFound();
  const { l } = found;
  return <div className="mx-auto grid max-w-2xl gap-8 pt-4"><div className="grid justify-items-start gap-2"><Link href="/sell" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('back')}</Link><h1 className="text-4xl">{t(l.publishedAt ? 'editLive' : 'editTitle')}</h1></div>
    <ListingForm id={l.id} live={l.status === 'active'} photos={found.photos} options={await formOptions(db, locale)} minPrice={formatMoney(lek(await minPrice(db)), locale)} initial={{ ...l, colours: l.colours as Colour[], brand: found.brand ?? '', material: l.material ?? '' }} /></div>;
}
