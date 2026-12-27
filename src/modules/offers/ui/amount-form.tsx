'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { parsePrice } from '@/modules/catalog/domain/listing';
import { buyerFee, type FeeRules, formatMoney, lek } from '@/shared/money';
import { Button } from '@/shared/ui/button';
import { TextField } from '@/shared/ui/fields';
import { lowestOffer, OFFER_HOURS } from '../domain/offer';
import type { OfferError } from './actions';

type Props = { asking: number; minimum: number; fee?: FeeRules; counter?: boolean; onSend: (amount: string) => Promise<'done' | OfferError>; onCancel?: () => void };
export function AmountForm({ asking, minimum, fee, counter, onSend, onCancel }: Props) {
  const t = useTranslations('Offer'), te = useTranslations('DealErrors'), locale = useLocale(), [text, setText] = useState(''), [problem, setProblem] = useState<OfferError | 'failed' | null>(null), [pending, start] = useTransition();
  const amount = parsePrice(text), money = (n: number) => formatMoney(lek(n), locale);
  const submit = () => start(async () => {
    try { const r = await onSend(text); if (r === 'done') { setText(''); setProblem(null); onCancel?.(); } else setProblem(r); }
    catch (e) { if (typeof (e as { digest?: string }).digest === 'string') throw e; setProblem('failed'); }
  });
  return <form onSubmit={e => { e.preventDefault(); submit(); }} className="grid gap-4">
    <TextField autoFocus={!!onCancel} inputMode="numeric" autoComplete="off" value={text} onChange={v => { setText(v); setProblem(null); }} label={t(counter ? 'counterAmount' : 'amount')} hint={t('range', { min: money(lowestOffer(asking, minimum)), max: money(asking), hours: OFFER_HOURS })} error={problem ? te(problem) : undefined} />
    {fee && <p role="status" className="text-sm empty:hidden">{amount !== null && amount < asking && amount >= lowestOffer(asking, minimum) && t('withFee', { total: money(amount + buyerFee(amount, fee)) })}</p>}
    <div className="flex flex-wrap gap-3"><Button type="submit" isDisabled={pending}>{t(counter ? 'sendCounter' : 'send')}</Button>{onCancel && <Button look="quiet" onPress={onCancel}>{t('cancel')}</Button>}</div></form>;
}
