import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { formatMoney, lek } from '@/shared/money';
import { Tag } from '@/shared/ui/feedback';
import type { ListingCardData } from '../application/read-listings';
import { Photo } from './photo';

export function ListingCard({ listing: l, preload }: { listing: ListingCardData; preload?: boolean }) {
  const locale = useLocale(), t = useTranslations('Listing');
  return <article className="relative min-w-0">
    <div className="relative overflow-hidden rounded-photo bg-line">
      {l.photo ? <Photo {...l.photo} alt="" preload={preload} sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" className="aspect-3/4 w-full object-cover" /> : <div className="aspect-3/4" />}
      {(l.status === 'reserved' || l.status === 'sold') && <span className="absolute bottom-3 left-0"><Tag tone="ink">{t(`status.${l.status}`)}</Tag></span>}
    </div>
    <p className="mt-2.5 font-display text-lg font-bold">{l.price === null ? '' : formatMoney(lek(l.price), locale)}</p>
    <h3 className="truncate font-sans text-base font-normal tracking-normal"><Link href={{ pathname: '/item/[id]', params: { id: l.id } }} className="after:absolute after:inset-0 hover:underline">{l.title}</Link></h3>
    <p className="text-sm text-muted">{[l.size, l.city].filter(Boolean).join(', ')}</p>
  </article>;
}
