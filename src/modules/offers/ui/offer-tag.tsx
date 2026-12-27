import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { formatMoney, lek } from '@/shared/money';
import type { OfferStatus } from '../domain/offer';
/** An offer looks like the price tag on a garment: a punched hole on a saffron edge while it can be answered. */
export function OfferTag({ offer: o, note, children }: { offer: { amount: number; status: OfferStatus; mine: boolean; items: string[] }; note?: string; children?: ReactNode }) {
  const t = useTranslations('Offer'), locale = useLocale(), edge = o.status === 'open' ? 'bg-saffron' : o.status === 'accepted' ? 'bg-green' : 'bg-line', over = o.status !== 'open' && o.status !== 'accepted';
  return <div className="grid grid-cols-[2.25rem_1fr] overflow-hidden rounded-control border border-line bg-surface">
    <span aria-hidden="true" className={`${edge} pt-5`}><span className="mx-auto block size-3.5 rounded-full bg-paper" /></span>
    <div className="grid min-w-0 justify-items-start gap-1 p-4"><p className="text-sm text-muted">{t(o.mine ? 'mine' : 'theirs')}{o.items.length > 0 && `, ${t('items', { n: o.items.length })}`}</p>
      <p className={`font-display text-2xl font-extrabold ${over ? 'text-muted line-through decoration-2' : ''}`}>{formatMoney(lek(o.amount), locale)}</p>
      {o.items.length > 0 && <ul className="list-disc pl-5 text-sm">{o.items.map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul>}
      <p className={`font-semibold ${o.status === 'accepted' ? 'text-green' : ''}`}>{t(`status.${o.status}`)}</p>{note && <p className="text-sm text-muted">{note}</p>}{children && <div className="mt-2 w-full">{children}</div>}</div></div>;
}
