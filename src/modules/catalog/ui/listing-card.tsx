import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { formatMoney, lek } from '@/shared/money';
import { Tag } from '@/shared/ui/feedback';
import type { ListingCardData } from '../application/read-listings';
import { Photo } from './photo';

export function ListingCard({ listing: l, preload }: { listing: ListingCardData; preload?: boolean }) {
  const locale = useLocale(), t = useTranslations('Listing');
  return <article className="relative min-w-0">
    <div className="relative">
      {l.photo ? <Photo {...l.photo} alt="" preload={preload} sizes="(min-width: 1024px) 20vw, (min-width: 768px) 33vw, 50vw" className="aspect-3/4 w-full object-cover" /> : <div className="aspect-3/4 bg-wash" />}
      {(l.status === 'reserved' || l.status === 'sold') && <span className="absolute top-3 left-3"><Tag tone="ink">{t(`status.${l.status}`)}</Tag></span>}
    </div>
    {l.price !== null && <p className="mt-3 text-lg leading-tight font-bold">{formatMoney(lek(l.price), locale)}</p>}
    <h3 className="mt-1 line-clamp-2 font-sans text-base leading-snug font-normal"><Link href={{ pathname: '/item/[id]', params: { id: l.id } }} className="after:absolute after:inset-0 hover:underline">{l.title}</Link></h3>
    {l.size && <p className="mt-0.5 font-type text-sm text-muted">{l.size}</p>}
  </article>;
}
