import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { currentUser } from '@/modules/identity';
import { NewPasswordForm } from '@/modules/identity/ui/forms';
import { buttonClass } from '@/shared/ui/button-class';
import { Notice } from '@/shared/ui/feedback';
import { Narrow } from '@/shared/ui/narrow';
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Auth'))('forgotTitle'), referrer: 'no-referrer' });
/** The email link leads here: with a token from the mock, or already signed in by /api/auth/callback with Supabase. */
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams, t = await getTranslations('Auth'), key = typeof token === 'string' ? token : '';
  if (!key && !(await currentUser()).identity) return <Narrow title={t('forgotTitle')}><Notice tone="error">{t('linkOld')}</Notice><Link href="/forgot-password" className={buttonClass('primary', true)}>{t('sendLink')}</Link></Narrow>;
  return <Narrow title={t('forgotTitle')}><NewPasswordForm token={key} /></Narrow>;
}
