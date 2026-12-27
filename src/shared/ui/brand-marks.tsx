import { useId } from 'react';
import { brand } from '@/config/brand';

/** The mark: a chest seen from the front, lid lifted. */
export function Logo() {
  return <span className="inline-flex items-center gap-2 font-display text-[1.4rem] font-extrabold tracking-tight">
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path className="fill-cherry" d="M3 14h24v12H3z" /><path className="fill-cherry" d="m5 4 20 3v3.500L4.500 8z" /><path className="fill-saffron" d="m15 16 4 4-4 4-4-4z" /></svg>
    {brand.name}
  </span>;
}
/** Woven band. Decorative and rare: at most one per screen. */
export function WovenBand({ className = 'h-4' }: { className?: string }) {
  const id = useId();
  return <svg className={`block w-full ${className}`} aria-hidden="true"><defs><pattern id={id} width="48" height="16" patternUnits="userSpaceOnUse">
    <path className="fill-brand" d="M0 0h48v16H0z" /><path className="fill-saffron" d="m12 2 6 6-6 6-6-6z" /><path className="fill-brand" d="m12 5.500 2.500 2.500-2.500 2.500L9.500 8z" />
    <path className="stroke-on-brand" strokeWidth="1.500" fill="none" d="m24 3 5 5-5 5M31 3l5 5-5 5M38 3l5 5-5 5" /></pattern></defs><rect width="100%" height="100%" fill={`url(#${id})`} /></svg>;
}
/** Signature moment: use only when an item is published or an order is completed. */
export function ChestOpening({ label }: { label: string }) {
  return <div role="img" aria-label={label} className="mx-auto w-44 pt-24">
    <div className="relative"><div className="chest-lid absolute inset-x-0 -top-7 h-7 border-b-4 border-saffron bg-brand" />
      <div className="absolute inset-x-0 bottom-full h-20 overflow-hidden"><svg className="chest-item mx-auto h-full" viewBox="0 0 80 80" aria-hidden="true"><path className="fill-saffron" d="m26 34 6-4q8 12 16 0l6 4-3 18 12 28H17l12-28z" /></svg></div>
      <div className="relative grid h-20 place-items-center border-t-4 border-saffron bg-brand"><span className="size-7 rotate-45 bg-saffron" /></div></div>
  </div>;
}
