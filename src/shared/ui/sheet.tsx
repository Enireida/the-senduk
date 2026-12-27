import type { ReactNode } from 'react';
/** The plain boxes this shop is made of. */
export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`min-w-0 bg-surface p-5 shadow-sheet sm:p-7 ${className}`}>{children}</div>;
export const TornSheet = ({ children }: { children: ReactNode }) => <div className="min-w-0 bg-surface p-5 shadow-sheet">{children}</div>;
export const GarmentTag = ({ children }: { children: ReactNode }) => <div className="grid min-w-0 gap-3 bg-wash p-5">{children}</div>;
/** For addresses. */
export const Envelope = ({ children }: { children: ReactNode }) => <div className="min-w-0 bg-surface p-5 shadow-sheet sm:p-6">{children}</div>;
/** Key, dotted leader, value. */
export const Leader = ({ name, children }: { name: ReactNode; children: ReactNode }) => <div className="flex items-baseline gap-2"><dt className="min-w-0 break-words">{name}</dt><span aria-hidden="true" className="min-w-3 grow border-b border-line" /><dd className="max-w-[65%] shrink-0 text-right break-words">{children}</dd></div>;
