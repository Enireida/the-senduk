import Image from 'next/image';
import type { ReactNode } from 'react';
import { brand } from '@/config/brand';
import { Card } from './sheet';
export const Narrow = ({ title, text, children, photo }: { title: string; text?: string; children: ReactNode; photo?: 'varese' | 'tyl' }) => <div className="flex flex-wrap items-center justify-center gap-10 pt-2 sm:pt-6 lg:gap-20"><Card className="grid w-full max-w-md gap-6"><div className="grid gap-2"><h1 className="text-4xl">{title}</h1>{text && <p className="text-muted">{text}</p>}</div>{children}</Card>
  {photo && <div aria-hidden="true" className="relative hidden h-150 w-120 bg-surface p-3.5 shadow-sheet lg:block"><Image src={`/ui/${photo}.webp`} alt="" width={900} height={1200} sizes="480px" className="size-full object-cover" /><span className="absolute inset-3.5 bg-linear-to-t from-ink/85 to-transparent to-60%" /><span className="absolute bottom-10 left-9 max-w-[4em] font-display text-7xl leading-[.9] text-saffron">{brand.name}</span></div>}</div>;
