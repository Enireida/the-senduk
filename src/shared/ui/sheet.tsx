import type { ReactNode } from 'react';
import { Hole } from './brand-marks';
/** The papers this shop is made of. */
export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`min-w-0 bg-surface p-5 shadow-sheet sm:p-7 ${className}`}>{children}</div>;
export const TornSheet = ({ children }: { children: ReactNode }) => <div className="torn-shade min-w-0"><div className="torn px-5">{children}</div></div>;
export const GarmentTag = ({ children }: { children: ReactNode }) => <div className="torn-shade min-w-0"><div className="garment-tag kraft grid gap-3 px-5 pt-4 pb-6"><Hole />{children}</div></div>;
/** An airmail envelope, for addresses. */
export const Envelope = ({ children }: { children: ReactNode }) => <div className="airmail min-w-0 p-3 shadow-sheet"><div className="bg-surface p-4 sm:p-6">{children}</div></div>;
/** Key, dotted leader, value, as on a typed list. */
export const Leader = ({ name, children }: { name: ReactNode; children: ReactNode }) => <div className="flex items-baseline gap-2"><dt className="min-w-0 break-words">{name}</dt><span aria-hidden="true" className="min-w-3 grow border-b-2 border-dotted border-rust/50" /><dd className="max-w-[65%] shrink-0 text-right break-words">{children}</dd></div>;
