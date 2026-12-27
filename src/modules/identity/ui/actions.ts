'use server';
import { getLocale, getTranslations } from 'next-intl/server';
import { clientIp } from '@/shared/rate-limit/client-ip';
import { redirect as redirectExternal } from 'next/navigation';
import { z } from 'zod';
import { brand } from '@/config/brand';
import { cities } from '@/config/cities';
import { redirect } from '@/i18n/navigation';
import { env } from '@/shared/config/env';
import { systemDb } from '@/shared/db/server';
import { allow } from '@/shared/rate-limit';
import { auth, currentUser } from '..';
import { register, updateProfile } from '../application/account';
import { sendPhoneCode, verifyPhoneCode } from '../application/phone-verification';
import { normalisePhone } from '../domain/phone';
import { parseUsername } from '../domain/username';
import { smsSender } from '../infrastructure/sms';
import type { FormState } from './form-state';

const text = (f: FormData, k: string) => { const v = f.get(k); return typeof v === 'string' ? v : ''; };
const credentials = z.object({ email: z.email().max(200), password: z.string().min(8).max(200) });
const go = async (href: '/' | '/welcome' | '/account'): Promise<never> => redirect({ href, locale: await getLocale() });

async function readCredentials(form: FormData, action: string): Promise<{ data: z.infer<typeof credentials> } | { state: FormState }> {
  const values = { email: text(form, 'email') }, parsed = credentials.safeParse({ email: values.email.trim(), password: text(form, 'password') });
  if (!parsed.success) return { state: { values, errors: Object.fromEntries(parsed.error.issues.map(i => [String(i.path[0]), i.path[0] === 'email' ? 'email' : 'password'])) } };
  const db = systemDb(), ip = await clientIp();
  if (!(await allow(db, `${action}:ip:${ip}`, 30, 900)) || !(await allow(db, `${action}:${parsed.data.email.toLowerCase()}`, 10, 900))) return { state: { values, message: 'too_many' } };
  return { data: parsed.data };
}
export async function signUpAction(_: FormState, form: FormData): Promise<FormState> {
  const r = await readCredentials(form, 'signup');
  if ('state' in r) return r.state;
  const result = await auth().signUp(r.data.email, r.data.password);
  if (!result.ok) return { values: { email: r.data.email }, message: result.error };
  return result.next === 'check_email' ? { success: 'check_email' } : go('/welcome');
}
export async function signInAction(_: FormState, form: FormData): Promise<FormState> {
  const r = await readCredentials(form, 'signin');
  if ('state' in r) return r.state;
  const result = await auth().signIn(r.data.email, r.data.password);
  return result.ok ? go('/account') : { values: { email: r.data.email }, message: result.error };
}
export async function forgotAction(_: FormState, form: FormData): Promise<FormState> {
  const values = { email: text(form, 'email') }, email = credentials.shape.email.safeParse(values.email.trim()), db = systemDb();
  if (!email.success) return { values, errors: { email: 'email' } };
  if (!(await allow(db, `reset:ip:${await clientIp()}`, 10, 900)) || !(await allow(db, `reset:${email.data.toLowerCase()}`, 3, 900))) return { values, message: 'too_many' };
  await auth().requestPasswordReset(email.data);
  return { success: 'link_sent' };
}
export async function newPasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const password = credentials.shape.password.safeParse(text(form, 'password'));
  if (!password.success) return { errors: { password: 'password' } };
  if (!(await allow(systemDb(), `newpass:ip:${await clientIp()}`, 20, 900))) return { message: 'too_many' };
  const result = await auth().setPassword(password.data, text(form, 'token').slice(0, 100));
  return result.ok ? go('/account') : { message: result.error };
}
export async function googleAction() {
  const url = await auth().googleSignInUrl(`${env().APP_URL}/api/auth/callback`);
  if (url) redirectExternal(url);
}
export async function signOutAction() { await auth().signOut(); await go('/'); }

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const { identity } = await currentUser();
  if (!identity) return { message: 'signed_out' };
  const values = { username: text(form, 'username'), city: text(form, 'city') }, username = parseUsername(values.username), city = z.enum(cities).safeParse(values.city), errors: Record<string, string> = {};
  if (!username) errors.username = 'username';
  if (!city.success) errors.city = 'city';
  if (form.get('terms') !== 'on') errors.terms = 'terms';
  if (!username || !city.success || errors.terms) return { values, errors };
  const result = await register(systemDb(), identity, { username, city: city.data, locale: await getLocale() });
  return result === 'username_taken' ? { values, errors: { username: 'username_taken' } } : go('/account');
}
export async function updateProfileAction(_: FormState, form: FormData): Promise<FormState> {
  const { member } = await currentUser();
  if (!member) return { message: 'signed_out' };
  const values = { city: text(form, 'city'), bio: text(form, 'bio').trim() }, city = z.enum(cities).safeParse(values.city);
  if (!city.success) return { values, errors: { city: 'city' } };
  if (values.bio.length > 400) return { values, errors: { bio: 'bio' } };
  await updateProfile(systemDb(), member.id, { city: city.data, bio: values.bio });
  return { values, success: 'saved' };
}
export async function phoneAction(previous: FormState, form: FormData): Promise<FormState> {
  const { member } = await currentUser(), sms = smsSender();
  if (!member) return { message: 'signed_out' };
  if (!sms) return { message: 'sms_unavailable' };
  const db = systemDb(), secret = env().OTP_SECRET;
  if (form.get('step') === 'code') {
    const phone = previous.values?.phone ?? '', code = text(form, 'code').replace(/\s/g, '');
    const result = /^\d{6}$/.test(code) ? await verifyPhoneCode({ db, secret }, { userId: member.id, code }) : 'wrong_code';
    if (result === 'verified') return { success: 'phone_verified' };
    return result === 'wrong_code' ? { success: 'code_sent', values: { phone }, errors: { code: 'wrong_code' } } : { values: { phone }, message: result };
  }
  const raw = text(form, 'phone'), phone = normalisePhone(raw);
  if (!phone) return { values: { phone: raw }, errors: { phone: 'phone' } };
  const t = await getTranslations('Sms');
  const result = await sendPhoneCode({ db, sms, secret }, { userId: member.id, phone, ip: await clientIp(), message: code => t('verify', { code, brand: brand.name }) });
  return result === 'sent' ? { success: 'code_sent', values: { phone } } : { values: { phone: raw }, message: result };
}
