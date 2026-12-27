import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney, lek } from '@/shared/money';
import { Tag } from '@/shared/ui/feedback';
import type { ListingCardData } from '../application/latest-listings';

/** Not a link yet: the item page is built in phase 2. */
export function ListingCard({ listing: l, priority }: { listing: ListingCardData; priority?: boolean }) {
  const locale = useLocale(), t = useTranslations('Listing');
  return <article className="min-w-0">
    <div className="relative overflow-hidden rounded-photo bg-line">
      {l.photo ? <Image src={l.photo.path} width={l.photo.width} height={l.photo.height} alt={l.title} preload={priority} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-3/4 w-full object-cover" /> : <div className="aspect-3/4" />}
      {(l.status === 'reserved' || l.status === 'sold') && <span className="absolute bottom-3 left-0"><Tag tone="ink">{t(l.status)}</Tag></span>}
    </div>
    <p className="mt-2.5 font-display text-lg font-bold">{formatMoney(lek(l.price), locale)}</p>
    <h3 className="truncate font-sans text-base font-normal tracking-normal">{l.title}</h3>
    <p className="text-sm text-muted">{[l.size, l.city].filter(Boolean).join(', ')}</p>
  </article>;
}
