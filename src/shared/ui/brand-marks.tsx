import { useId } from 'react';
import { brand } from '@/config/brand';

export const Logo = () => <span className="font-display text-[1.7rem] leading-none whitespace-nowrap lg:text-[2.1rem]">{brand.name}</span>;
const spots = { hero: [['right-6 top-10 size-9 rotate-12 text-pink lg:right-10 lg:size-14'], ['right-20 top-24 size-5 -rotate-10 text-saffron lg:right-28 lg:size-7']], band: [['left-[56%] top-8 size-8 rotate-12 lg:size-11'], ['right-7 top-14 size-6 -rotate-16 lg:size-8']] };
export const Stars = ({ on }: { on: keyof typeof spots }) => spots[on].map(([c]) => <svg key={c} aria-hidden="true" viewBox="0 0 24 24" className={`pointer-events-none absolute ${c}`}><path fill="currentColor" d="m12 1 3 7.600 8.200.5-6.300 5.200 2.100 8-7-4.400-7 4.400 2.100-8L.8 9.100l8.200-.5z" /></svg>);
/** The punched hole of a cardboard tag. */
export const Hole = () => <span aria-hidden="true" className="mx-auto block size-6 rounded-full border-5 border-rust bg-surface" />;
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
