'use client';
import { useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/feedback';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) { const t = useTranslations('Errors'); return <EmptyState title={t('title')} text={t('text')} action={<Button onPress={reset}>{t('retry')}</Button>} />; }
