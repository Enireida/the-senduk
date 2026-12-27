import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { formatMoney, lek } from '@/shared/money';
import type { OfferStatus } from '../domain/offer';
/** An offer in a conversation: tinted while it counts, plain once it is over. */
export function OfferTag({ offer: o, note, children }: { offer: { amount: number; status: OfferStatus; mine: boolean; items: string[] }; note?: string; children?: ReactNode }) {
  const t = useTranslations('Offer'), locale = useLocale(), over = o.status !== 'open' && o.status !== 'accepted';
  return <div className={`p-5 shadow-sheet ${over ? 'bg-surface' : 'bg-wash'}`}>
    <div className="grid min-w-0 justify-items-start gap-1"><p className="text-sm">{t(o.mine ? 'mine' : 'theirs')}{o.items.length > 0 && `, ${t('items', { n: o.items.length })}`}</p>
      <p className={`text-2xl font-bold ${over ? 'text-muted line-through decoration-2' : ''}`}>{formatMoney(lek(o.amount), locale)}</p>
      {o.items.length > 0 && <ul className="list-disc pl-5 text-sm">{o.items.map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul>}
      <p className={`font-semibold ${o.status === 'accepted' ? 'text-ink' : ''}`}>{t(`status.${o.status}`)}</p>{note && <p className="text-sm">{note}</p>}{children && <div className="mt-2 w-full">{children}</div>}</div></div>;
}
