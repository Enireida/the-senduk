import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { formatMoney, lek } from '@/shared/money';
import { Hole } from '@/shared/ui/brand-marks';
import type { OfferStatus } from '../domain/offer';
/** An offer looks like the price tag on a garment: cardboard while it counts, plain paper once it is over. */
export function OfferTag({ offer: o, note, children }: { offer: { amount: number; status: OfferStatus; mine: boolean; items: string[] }; note?: string; children?: ReactNode }) {
  const t = useTranslations('Offer'), locale = useLocale(), over = o.status !== 'open' && o.status !== 'accepted';
  return <div className="torn-shade"><div className={`garment-tag px-5 pt-4 pb-5 ${over ? 'bg-surface' : 'kraft'}`}><Hole />
    <div className="grid min-w-0 justify-items-start gap-1 pt-2"><p className="text-sm">{t(o.mine ? 'mine' : 'theirs')}{o.items.length > 0 && `, ${t('items', { n: o.items.length })}`}</p>
      <p className={`font-display text-3xl ${over ? 'text-muted line-through decoration-2' : ''}`}>{formatMoney(lek(o.amount), locale)}</p>
      {o.items.length > 0 && <ul className="list-disc pl-5 text-sm">{o.items.map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul>}
      <p className={`font-semibold ${o.status === 'accepted' ? 'text-ink' : ''}`}>{t(`status.${o.status}`)}</p>{note && <p className="text-sm">{note}</p>}{children && <div className="mt-2 w-full">{children}</div>}</div></div></div>;
}
