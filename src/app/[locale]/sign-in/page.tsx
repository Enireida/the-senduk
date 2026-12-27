import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { currentUser } from '@/modules/identity';
import { GoogleButton } from '@/modules/identity/ui/google-button';
import { SignInForm } from '@/modules/identity/ui/forms';
import { Narrow } from '@/shared/ui/narrow';
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Auth'))('signIn') });
export default async function Page() { const t = await getTranslations('Auth'); if ((await currentUser()).identity) redirect({ href: '/account', locale: await getLocale() }); return <Narrow title={t('signIn')} photo="varese"><GoogleButton /><SignInForm /></Narrow>; }
