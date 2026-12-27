'use client';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { Button } from '@/shared/ui/button';
import { TextField } from '@/shared/ui/fields';
import { sendAction, type SendProblem, startAction } from './actions';

/** The text stays in the field unless it was really sent. */
function useSend(send: (text: string) => Promise<'sent' | SendProblem>) {
  const t = useTranslations('DealErrors'), [text, setText] = useState(''), [problem, setProblem] = useState<SendProblem | 'failed' | null>(null), [pending, start] = useTransition();
  const submit = () => start(async () => {
    try { const r = await send(text); if (r === 'sent') { setText(''); setProblem(null); } else setProblem(r); }
    catch (e) { if (typeof (e as { digest?: string }).digest === 'string') throw e; setProblem('failed'); } // a redirect travels as an error too
  });
  return { pending, submit, field: { value: text, onChange: setText, maxLength: 1000, multiline: true, error: problem ? t(problem) : undefined } };
}
export function Composer({ conversationId }: { conversationId: string }) {
  const t = useTranslations('Conversation'), { pending, submit, field } = useSend(text => sendAction(conversationId, text));
  return <form onSubmit={e => { e.preventDefault(); submit(); }} className="grid grid-cols-[1fr_auto] items-end gap-2 [&_textarea]:h-12 [&_textarea]:resize-none">
    <TextField {...field} label={t('write')} placeholder={t('placeholder')} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); if (!pending) submit(); } }} />
    <Button type="submit" isDisabled={pending}>{t(pending ? 'sending' : 'send')}</Button></form>;
}
export function FirstMessage({ listingId, onCancel }: { listingId: string; onCancel: () => void }) {
  const t = useTranslations('Offer'), { pending, submit, field } = useSend(text => startAction(listingId, text));
  return <form onSubmit={e => { e.preventDefault(); submit(); }} className="grid gap-4"><TextField {...field} autoFocus label={t('firstMessage')} /><div className="flex flex-wrap gap-3"><Button type="submit" isDisabled={pending}>{t('sendMessage')}</Button><Button look="quiet" onPress={onCancel}>{t('cancel')}</Button></div></form>;
}
