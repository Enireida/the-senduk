import type { ListingCardData } from '../application/read-listings';
import { ListingCard } from './listing-card';
/** Everything a seller has. */
export const Rack = ({ items }: { items: ListingCardData[] }) => <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">{items.map(l => <li key={l.id} className="min-w-0"><ListingCard listing={l} /></li>)}</ul>;
