import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ForgotForm } from '@/modules/identity/ui/forms';
import { MockMailNote } from '@/modules/identity/ui/mock-sms-note';
import { Narrow } from '@/shared/ui/narrow';
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Auth'))('forgotTitle') });
export default async function Page() { const t = await getTranslations('Auth'); return <Narrow title={t('forgotTitle')} text={t('forgotText')}><MockMailNote /><ForgotForm /></Narrow>; }
