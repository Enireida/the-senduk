import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { formatMoney, lek } from '@/shared/money';
import { Tag } from '@/shared/ui/feedback';
import type { ListingCardData } from '../application/read-listings';
import { Photo } from './photo';

export function ListingCard({ listing: l, preload }: { listing: ListingCardData; preload?: boolean }) {
  const locale = useLocale(), t = useTranslations('Listing');
  return <article className="relative min-w-0">
    <div className="relative bg-surface p-2 shadow-sheet">
      {l.photo ? <Photo {...l.photo} alt="" preload={preload} sizes="(min-width: 1024px) 20vw, (min-width: 768px) 33vw, 50vw" className="aspect-3/4 w-full object-cover" /> : <div className="aspect-3/4 bg-wash" />}
      {(l.status === 'reserved' || l.status === 'sold') && <span className="absolute top-4 left-4"><Tag tone="ink">{t(`status.${l.status}`)}</Tag></span>}
      {l.price !== null && <p className="price-flag kraft absolute bottom-4 -left-1 flex items-center gap-2 py-1.5 pr-3 pl-5 font-display text-lg leading-tight whitespace-nowrap"><span aria-hidden="true" className="size-2 rounded-full border-2 border-rust bg-surface" />{formatMoney(lek(l.price), locale)}</p>}
    </div>
    <h3 className="mt-3 line-clamp-2 font-sans text-base leading-snug"><Link href={{ pathname: '/item/[id]', params: { id: l.id } }} className="after:absolute after:inset-0 hover:underline">{l.title}</Link></h3>
    <p className="mt-0.5 font-type text-sm text-muted">{[l.size, l.city].filter(Boolean).join(', ')}</p>
  </article>;
}
