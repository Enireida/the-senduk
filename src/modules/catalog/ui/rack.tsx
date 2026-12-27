import type { ListingCardData } from '../application/read-listings';
import { ListingCard } from './listing-card';
const swing = ['rotate-[-1.2deg]', 'rotate-[.9deg]', 'rotate-[-.6deg]', 'rotate-[1.3deg]'];
/** A seller's stall: every piece hangs from the rail on its own hanger. */
export const Rack = ({ items }: { items: ListingCardData[] }) => <ul className="grid grid-cols-2 gap-x-4.5 gap-y-10 md:grid-cols-3 lg:grid-cols-4">{items.map((l, i) => <li key={l.id} className="relative min-w-0 pt-21">
  <span aria-hidden="true" className="rail absolute -inset-x-2.5 top-2.5 h-2.75" />
  <svg aria-hidden="true" viewBox="0 0 160 92" className="absolute top-0 left-1/2 w-36 -translate-x-1/2 overflow-visible"><path className="stroke-ink/80" d="M80 44V30c0-6 13-8 13-18S70-1 67 10" fill="none" strokeWidth="4" strokeLinecap="round" /><path fill="#c98f4e" stroke="#8a5524" strokeWidth="2" d="M80 40C60 52 30 66 8 78c-5 3-3 10 3 10h138c6 0 8-7 3-10-22-12-52-26-72-38Z" /><path className="fill-line" d="M80 53C64 62 46 71 30 79h100C114 71 96 62 80 53Z" /></svg>
  <div className={`relative origin-[50%_-60px] ${swing[i % 4]}`}><ListingCard listing={l} /></div></li>)}</ul>;
