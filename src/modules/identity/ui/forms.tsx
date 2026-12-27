'use client';
import { useTranslations } from 'next-intl';
import { startTransition, useActionState, type FormEvent, type ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/shared/ui/button';
import { CityField } from '@/shared/ui/city-field';
import { Notice } from '@/shared/ui/feedback';
import { Checkbox, TextField } from '@/shared/ui/fields';
import { forgotAction, newPasswordAction, phoneAction, registerAction, signInAction, signUpAction, updateProfileAction } from './actions';
import type { FormState } from './form-state';

type Action = (s: FormState, f: FormData) => Promise<FormState>;
type Key = Parameters<ReturnType<typeof useTranslations<'FormErrors'>>>[0];
function useForm(action: Action) {
  const [state, dispatch, pending] = useActionState(action, {}), t = useTranslations('FormErrors');
  // Submitting this way keeps what the person typed; plain form actions reset the fields.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => dispatch(data)); };
  const error = (k: string) => (state.errors?.[k] ? t(state.errors[k] as Key) : undefined);
  return { state, pending, error, form: { action: dispatch, onSubmit, noValidate: true, className: 'grid gap-5' }, message: state.message ? <Notice tone="error">{t(state.message as Key)}</Notice> : null as ReactNode };
}
export function SignInForm() {
  const t = useTranslations('Auth'), { form, pending, error, message } = useForm(signInAction);
  return <form {...form}>{message}<TextField name="email" type="email" autoComplete="email" label={t('email')} error={error('email')} /><TextField name="password" type="password" autoComplete="current-password" label={t('password')} error={error('password')} /><Button type="submit" isDisabled={pending} wide>{t('signIn')}</Button><p><Link href="/forgot-password" className="font-semibold underline underline-offset-4">{t('forgot')}</Link></p><p>{t('noAccount')} <Link href="/sign-up" className="font-semibold underline underline-offset-4">{t('signUp')}</Link></p></form>;
}
export function ForgotForm() {
  const t = useTranslations('Auth'), { form, pending, error, message, state } = useForm(forgotAction);
  if (state.success) return <Notice tone="success">{t('linkSent')}</Notice>;
  return <form {...form}>{message}<TextField name="email" type="email" autoComplete="email" label={t('email')} error={error('email')} /><Button type="submit" isDisabled={pending} wide>{t('sendLink')}</Button><p><Link href="/sign-in" className="font-semibold underline underline-offset-4">{t('signIn')}</Link></p></form>;
}
export function NewPasswordForm({ token }: { token: string }) {
  const t = useTranslations('Auth'), { form, pending, error, message, state } = useForm(newPasswordAction);
  return <form {...form}>{message}{state.message === 'reset_expired' && <p><Link href="/forgot-password" className="font-semibold underline underline-offset-4">{t('sendLink')}</Link></p>}<input type="hidden" name="token" value={token} /><TextField name="password" type="password" autoComplete="new-password" label={t('newPassword')} hint={t('passwordHint')} error={error('password')} /><Button type="submit" isDisabled={pending} wide>{t('savePassword')}</Button></form>;
}
export function SignUpForm() {
  const t = useTranslations('Auth'), { form, pending, error, message, state } = useForm(signUpAction);
  if (state.success) return <Notice tone="success">{t('checkEmail')}</Notice>;
  return <form {...form}>{message}<TextField name="email" type="email" autoComplete="email" label={t('email')} error={error('email')} /><TextField name="password" type="password" autoComplete="new-password" label={t('password')} hint={t('passwordHint')} error={error('password')} /><Button type="submit" isDisabled={pending} wide>{t('signUp')}</Button><p>{t('haveAccount')} <Link href="/sign-in" className="font-semibold underline underline-offset-4">{t('signIn')}</Link></p></form>;
}
export function RegisterForm() {
  const t = useTranslations('Welcome'), { form, pending, error, message, state } = useForm(registerAction);
  return <form {...form}>{message}<TextField name="username" autoComplete="username" label={t('username')} hint={t('usernameHint')} error={error('username')} /><CityField name="city" label={t('city')} placeholder={t('chooseCity')} defaultValue={state.values?.city} error={error('city')} /><Checkbox name="terms" error={error('terms')}>{t.rich('terms', { terms: c => <Link href="/terms" target="_blank" className="underline underline-offset-4">{c}</Link>, privacy: c => <Link href="/privacy" target="_blank" className="underline underline-offset-4">{c}</Link> })}</Checkbox><Button type="submit" isDisabled={pending} wide>{t('submit')}</Button></form>;
}
export function ProfileForm({ city, bio }: { city: string; bio: string }) {
  const t = useTranslations('Account'), { form, pending, error, message, state } = useForm(updateProfileAction);
  return <form {...form}>{message}<CityField name="city" label={t('city')} defaultValue={state.values?.city ?? city} error={error('city')} /><TextField name="bio" multiline maxLength={400} label={t('bio')} hint={t('bioHint')} defaultValue={bio} error={error('bio')} /><div className="flex flex-wrap items-center gap-4"><Button type="submit" isDisabled={pending}>{t('save')}</Button>{state.success && !pending && <span role="status" className="font-semibold text-green">{t('saved')}</span>}</div></form>;
}
export function PhoneForm() {
  const t = useTranslations('Phone'), { form, pending, error, message, state } = useForm(phoneAction);
  if (state.success === 'phone_verified') return <Notice tone="success">{t('verified')}</Notice>;
  if (state.success === 'code_sent') return <form key="code" {...form}><input type="hidden" name="step" value="code" /><p>{t('sent', { phone: state.values?.phone ?? '' })}</p><TextField name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} label={t('code')} error={error('code')} /><Button type="submit" isDisabled={pending}>{t('confirm')}</Button></form>;
  return <form key="phone" {...form}>{message}<TextField name="phone" type="tel" autoComplete="tel" label={t('phone')} hint={t('hint')} placeholder="069 123 4567" defaultValue={state.values?.phone} error={error('phone')} /><Button type="submit" isDisabled={pending}>{t('send')}</Button></form>;
}
