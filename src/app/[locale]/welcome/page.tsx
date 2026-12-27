import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { currentUser } from '@/modules/identity';
import { RegisterForm } from '@/modules/identity/ui/forms';
import { Narrow } from '@/shared/ui/narrow';
export default async function Page() { const t = await getTranslations('Welcome'), { identity, member } = await currentUser(), locale = await getLocale(); if (!identity) redirect({ href: '/sign-in', locale }); if (member) redirect({ href: '/account', locale }); return <Narrow title={t('title')} text={t('text')}><RegisterForm /></Narrow>; }
