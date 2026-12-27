'use client';
import { useTranslations } from 'next-intl';
import { type FormEvent, startTransition, useActionState } from 'react';
import { cities } from '@/config/cities';
import { Button } from '@/shared/ui/button';
import { Choices } from '@/shared/ui/choices';
import { Notice } from '@/shared/ui/feedback';
import { SelectField, TextField } from '@/shared/ui/fields';
import { Envelope } from '@/shared/ui/sheet';
import type { Source } from '../application/checkout';
import type { Address } from '../domain/address';
import { cancelReasons } from '../domain/order-machine';
import { cancelAction, codeAction, type OrderState, placeAction, prepareAction, receivedAction } from './actions';

function useOrderForm(action: (s: OrderState, f: FormData) => Promise<OrderState>) {
  const t = useTranslations('OrderErrors'), [state, dispatch, pending] = useActionState(action, {});
  // Submitting this way keeps what the person typed, and tells the action which button was used.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter); startTransition(() => dispatch(data)); };
  return { state, pending, form: { action: dispatch, onSubmit, noValidate: true }, problem: state.problem && <Notice tone="error">{t(state.problem)}</Notice> };
}
function AddressFields({ state, start }: { state: OrderState; start: Partial<Address> }) {
  const t = useTranslations('Address'), value = (k: keyof Address) => state.values?.[k] ?? start[k] ?? '', error = (k: keyof Address) => { const e = state.errors?.[k]; return e && t(`errors.${e}`); };
  const phone = value('phone').replace(/^\+355/, '0');
  return <div className="grid gap-5 sm:grid-cols-2"><TextField name="fullName" autoComplete="name" label={t('fullName')} defaultValue={value('fullName')} error={error('fullName')} /><TextField name="phone" type="tel" autoComplete="tel-national" label={t('phone')} defaultValue={phone} error={error('phone')} />
    <SelectField name="municipality" label={t('municipality')} options={cities.map(c => ({ value: c, label: c }))} defaultValue={value('municipality')} error={error('municipality')} /><TextField name="locality" autoComplete="address-level3" label={t('locality')} defaultValue={value('locality')} />
    <TextField name="street" autoComplete="address-line1" label={t('street')} defaultValue={value('street')} error={error('street')} /><TextField name="landmark" label={t('landmark')} hint={t('landmarkHint')} defaultValue={value('landmark')} /></div>;
}
export function CheckoutForm({ source, expected, total, start }: { source: Source; expected: number; total: string; start: Partial<Address> }) {
  const t = useTranslations('Checkout'), { state, pending, form, problem } = useOrderForm(placeAction.bind(null, source, expected));
  return <form {...form} className="grid gap-6">{problem}<div><h2 className="text-2xl">{t('address')}</h2><p className="mt-1 text-muted">{t('private')}</p></div><Envelope><AddressFields state={state} start={start} /></Envelope><Button type="submit" wide isDisabled={pending}>{t('submit', { total })}</Button></form>;
}
export function PrepareForm({ orderId, start }: { orderId: string; start: Partial<Address> }) {
  const t = useTranslations('Order'), { state, pending, form, problem } = useOrderForm(prepareAction.bind(null, orderId));
  return <form {...form} className="grid gap-5">{problem}<div><h2 className="text-2xl">{t('pickup')}</h2><p className="mt-1 text-muted">{t('pickupText')}</p></div><Envelope><AddressFields state={state} start={start} /></Envelope><div><Button type="submit" isDisabled={pending}>{t('prepare')}</Button></div></form>;
}
export function CodeForm({ orderId, phone }: { orderId: string; phone: string }) {
  const t = useTranslations('Order'), { state, pending, form, problem } = useOrderForm(codeAction.bind(null, orderId));
  return <form {...form} className="grid max-w-sm gap-5">{problem}{state.sent && <Notice tone="success">{t('codeSent', { phone })}</Notice>}<TextField name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} label={t('code')} hint={phone} />
    <div className="flex flex-wrap gap-x-5 gap-y-2"><Button type="submit" name="step" value="confirm" isDisabled={pending}>{t('confirm')}</Button><Button type="submit" name="step" value="send" look="quiet" isDisabled={pending}>{t('resend')}</Button></div></form>;
}
export function CancelForm({ orderId, side }: { orderId: string; side: 'buyer' | 'seller' }) {
  const t = useTranslations('Order'), { pending, form, problem } = useOrderForm(cancelAction.bind(null, orderId));
  return <details><summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">{t('cancel')}</summary><form {...form} className="grid max-w-md gap-4 pt-2">{problem}<input type="hidden" name="side" value={side} /><Choices name="reason" legend={t('cancelWhy')} columns="" defaultValue={[cancelReasons[side][0]]} options={cancelReasons[side].map(r => ({ value: r, label: t(`reason.${r}`) }))} /><div><Button type="submit" look="secondary" isDisabled={pending}>{t('cancelNow')}</Button></div></form></details>;
}
export function ReceivedForm({ orderId }: { orderId: string }) {
  const t = useTranslations('Order'), { pending, form, problem } = useOrderForm(receivedAction.bind(null, orderId));
  return <form {...form} className="grid max-w-md justify-items-start gap-3">{problem}<Button type="submit" isDisabled={pending}>{t('received')}</Button><p className="text-sm text-muted">{t('receivedText')}</p><p className="text-sm text-muted">{t('problem')}</p></form>;
}
