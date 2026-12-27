'use client';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { Button } from '@/shared/ui/button';
import { Notice } from '@/shared/ui/feedback';
import { lowestOffer, type OfferAction } from '../domain/offer';
import { type OfferError, respondAction } from './actions';
import { AmountForm } from './amount-form';
/** `asking` is null when the items behind the offer can no longer be bought. */
export function OfferAnswer({ offerId, mine, asking, minimum }: { offerId: string; mine: boolean; asking: number | null; minimum: number }) {
  const t = useTranslations('Offer'), te = useTranslations('DealErrors'), [counter, setCounter] = useState(false), [problem, setProblem] = useState<OfferError | null>(null), [pending, start] = useTransition();
  const answer = (action: OfferAction) => start(async () => { const r = await respondAction(offerId, action, ''); setProblem(r === 'done' ? null : r); });
  if (counter && asking !== null) return <AmountForm counter asking={asking} minimum={minimum} onSend={amount => respondAction(offerId, 'counter', amount)} onCancel={() => setCounter(false)} />;
  return <div className="grid gap-3">{problem && <Notice tone="error">{te(problem)}</Notice>}{mine ? <div><Button look="secondary" isDisabled={pending} onPress={() => answer('withdraw')}>{t('withdraw')}</Button></div>
    : <div className="flex flex-wrap gap-x-4 gap-y-2">{asking !== null && <Button isDisabled={pending} onPress={() => answer('accept')}>{t('accept')}</Button>}{asking !== null && lowestOffer(asking, minimum) < asking && <Button look="secondary" isDisabled={pending} onPress={() => setCounter(true)}>{t('counter')}</Button>}<Button look="quiet" isDisabled={pending} onPress={() => answer('decline')}>{t('decline')}</Button></div>}</div>;
}
