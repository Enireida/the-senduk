'use client';
import { useTranslations } from 'next-intl';
import { type FormEvent, startTransition, useActionState } from 'react';
import { Button } from '@/shared/ui/button';
import { Notice } from '@/shared/ui/feedback';
import { SelectField, TextField } from '@/shared/ui/fields';
import { refuseReasons } from '../domain/order-machine';
import { importAction, scanAction } from './actions';

export function ScanForm({ trackingCode, status, total }: { trackingCode: string; status: string; total: number }) {
  const t = useTranslations('Operations'), te = useTranslations('OrderErrors'), to = useTranslations('Order'), [state, action, pending] = useActionState(scanAction.bind(null, trackingCode), {});
  const button = (type: 'pickup' | 'deliver' | 'refuse' | 'lose' | 'return_start' | 'return_done', look: 'primary' | 'secondary' | 'quiet' = 'primary') => <Button type="submit" name="type" value={type} look={look} isDisabled={pending}>{t(type)}</Button>;
  const row = 'flex flex-wrap items-end gap-3';
  return <div className="grid gap-4">{state.problem && <Notice tone="error">{te(state.problem)}</Notice>}
    {status === 'READY_TO_SHIP' && <form action={action}>{button('pickup')}</form>}{status === 'REFUSED' && <form action={action}>{button('return_start')}</form>}{status === 'RETURNING' && <form action={action}>{button('return_done')}</form>}
    {status === 'IN_TRANSIT' && <><form action={action} className={row}><TextField name="collected" inputMode="numeric" label={t('collected')} defaultValue={String(total)} />{button('deliver')}</form>
      <form action={action} className={row}><SelectField name="reason" label={t('reason')} options={refuseReasons.map(r => ({ value: r, label: to(`reason.${r}`) }))} defaultValue="not_home" />{button('refuse', 'secondary')}{button('lose', 'quiet')}</form></>}</div>;
}
export function ImportForm({ sample, today }: { sample: string; today: string }) {
  const t = useTranslations('Operations'), [state, dispatch, pending] = useActionState(importAction, {});
  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => dispatch(data)); };
  return <form action={dispatch} onSubmit={onSubmit} noValidate className="grid gap-5">{state.problem && <Notice tone="error">{state.problem === 'badLines' ? t('badLines', { lines: state.lines! }) : t(state.problem)}</Notice>}{state.matched !== undefined && <Notice tone={state.different ? 'info' : 'success'}>{t('imported', { matched: state.matched, different: state.different! })}</Notice>}
    <TextField key={sample} name="file" multiline label={t('file')} hint={t('fileHint')} defaultValue={sample} /><div className="flex flex-wrap items-end gap-4"><TextField name="period" type="date" label={t('period')} defaultValue={today} /><Button type="submit" isDisabled={pending}>{t('import')}</Button></div></form>;
}
