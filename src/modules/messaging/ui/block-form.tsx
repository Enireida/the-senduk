'use client';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { Button } from '@/shared/ui/button';
import { blockAction } from './actions';
export function BlockForm({ userId, username, blocked }: { userId: string; username: string; blocked: boolean }) {
  const t = useTranslations('Block'), [pending, start] = useTransition(), set = (on: boolean) => start(() => blockAction(userId, on));
  if (blocked) return <div className="grid justify-items-start gap-2"><p>{t('done', { username })}</p><Button look="secondary" isDisabled={pending} onPress={() => set(false)}>{t('unblock', { username })}</Button></div>;
  return <details><summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">{t('open', { username })}</summary><div className="grid max-w-prose justify-items-start gap-3 pt-2"><p className="text-muted">{t('text', { username })}</p><Button look="secondary" isDisabled={pending} onPress={() => set(true)}>{t('block')}</Button></div></details>;
}
