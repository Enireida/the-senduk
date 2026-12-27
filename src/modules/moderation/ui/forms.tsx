'use client';
import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { Button } from '@/shared/ui/button';
import { Choices } from '@/shared/ui/choices';
import { Notice } from '@/shared/ui/feedback';
import { TextField } from '@/shared/ui/fields';
import { type Reason, reasons } from '../domain/reasons';
import { decideAction, reportAction } from './actions';

export function ReportForm({ listingId }: { listingId: string }) {
  const t = useTranslations('Report'), [state, action, pending] = useActionState(reportAction.bind(null, listingId), 'idle');
  if (state === 'sent') return <Notice tone="success">{t('sent')}</Notice>;
  return <form action={action} className="grid gap-5 pt-4">{state === 'failed' && <Notice tone="error">{t('failed')}</Notice>}
    <Choices name="reason" legend={t('reason')} columns="" options={reasons.map(r => ({ value: r, label: t(`reasons.${r}`) }))} error={state === 'choose' ? t('choose') : undefined} />
    <TextField name="details" multiline maxLength={500} label={t('details')} /><Button type="submit" look="secondary" isDisabled={pending}>{t('send')}</Button></form>;
}
export function DecisionForm({ listingId, suggested }: { listingId: string; suggested: Reason }) {
  const t = useTranslations('Moderation'), tr = useTranslations('Report'), [state, action, pending] = useActionState(decideAction.bind(null, listingId), 'idle'), id = `r-${listingId}`;
  return <form action={action} className="grid gap-3">{state === 'busy' && <Notice tone="error">{t('busy')}</Notice>}
    <label htmlFor={id} className="font-semibold">{t('reason')}</label><select id={id} name="removeReason" defaultValue={suggested} className="min-h-12 rounded-control border border-control bg-surface px-3">{reasons.map(r => <option key={r} value={r}>{tr(`reasons.${r}`)}</option>)}</select>
    <div className="flex flex-wrap gap-3"><Button type="submit" name="kind" value="remove" isDisabled={pending}>{t('remove')}</Button><Button type="submit" name="kind" value="dismiss" look="secondary" isDisabled={pending}>{t('dismiss')}</Button></div></form>;
}
export function RestoreForm({ listingId }: { listingId: string }) {
  const t = useTranslations('Moderation'), [, action, pending] = useActionState(decideAction.bind(null, listingId), 'idle');
  return <form action={action}><Button type="submit" name="kind" value="restore" look="secondary" isDisabled={pending}>{t('restore')}</Button></form>;
}
