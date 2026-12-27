import { getTranslations } from 'next-intl/server';
import { env } from '@/shared/config/env';
import { Notice } from '@/shared/ui/feedback';
/** Says where the code is while SMS is `MOCK`. Shows nothing with a real provider. */
export async function MockSmsNote() {
  if (env().SMS_PROVIDER !== 'mock') return null;
  return <Notice tone="info">{(await getTranslations('Sms'))('mock', { file: '.local/sms.log' })}</Notice>;
}
/** The same for email, while sign-in itself is `MOCK`. */
export async function MockMailNote() {
  if (env().AUTH_PROVIDER !== 'mock') return null;
  return <Notice tone="info">{(await getTranslations('Auth'))('mock', { file: '.local/mail.log' })}</Notice>;
}
