import type { ComponentProps, ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import type { ListingCardData } from '../application/read-listings';
import { ListingCard } from './listing-card';

export const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5">{children}</div>;
/** A titled group of items. With `more`, the title has a link to the whole list beside it. */
export function ListingRow({ title, items, more, preload = 0 }: { title: string; items: ListingCardData[]; more?: { href: ComponentProps<typeof Link>['href']; text: string }; preload?: number }) {
  if (!items.length) return null;
  return <section className="grid gap-5"><div className="flex items-baseline justify-between gap-4"><h2 className="text-2xl lg:text-3xl">{title}</h2>{more && <Link href={more.href} aria-label={`${more.text}: ${title}`} className="shrink-0 py-2 font-semibold text-cherry underline underline-offset-4">{more.text}</Link>}</div>
    <Grid>{items.map((l, i) => <ListingCard key={l.id} listing={l} preload={i < preload} />)}</Grid></section>;
}
