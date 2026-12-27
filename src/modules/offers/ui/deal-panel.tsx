'use client';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/i18n/navigation';
import { FirstMessage } from '@/modules/messaging/ui/message-form';
import type { FeeRules } from '@/shared/money';
import { Button } from '@/shared/ui/button';
import { buttonClass } from '@/shared/ui/button-class';
import { Notice } from '@/shared/ui/feedback';
import { lowestOffer } from '../domain/offer';
import { offerAction } from './actions';
import { AmountForm } from './amount-form';
import { BundleButton } from './bundle-button';

type Props = { listingId: string; price: number; minimum: number; fee: FeeRules; status: string; member: boolean; conversationId: string | null; closed: boolean; bundled: boolean; seller: string; canBuy: boolean; orderId: string | null };
/** What a visitor can do with somebody else's item. */
export function DealPanel({ listingId, price, minimum, fee, status, member, conversationId, closed, bundled, seller, canBuy, orderId }: Props) {
  const t = useTranslations('Offer'), [open, setOpen] = useState<'offer' | 'message' | null>(null), close = () => setOpen(null), active = status === 'active';
  const talk = conversationId && <Link href={{ pathname: '/inbox/[id]', params: { id: conversationId } }} className={buttonClass('secondary', true)}>{t('open')}</Link>;
  if (orderId) return <div className="grid gap-3"><Link href={{ pathname: '/orders/[id]', params: { id: orderId } }} className={buttonClass('primary', true)}>{t('seeOrder')}</Link>{talk}</div>;
  if (status === 'sold') return <div className="grid gap-3"><Notice tone="info">{t('sold')}</Notice>{talk}</div>;
  if (!member) return <div className="grid gap-3"><Link href="/sign-in" className={buttonClass('primary', true)}>{t('signIn')}</Link><p className="text-sm text-muted">{t(canBuy ? 'payOnDelivery' : 'soon')}</p></div>;
  if (closed) return <Notice tone="info">{t('closed')}</Notice>;
  if (open === 'offer') return <AmountForm asking={price} minimum={minimum} fee={fee} onSend={amount => offerAction([listingId], amount)} onCancel={close} />;
  if (open === 'message') return <FirstMessage listingId={listingId} onCancel={close} />;
  return <div className="grid gap-3">
    {active && canBuy && <Link href={{ pathname: '/checkout', query: { item: listingId } }} className={buttonClass('primary', true)}>{t('buy')}</Link>}
    {active && lowestOffer(price, minimum) < price && <Button look={canBuy ? 'secondary' : 'primary'} wide onPress={() => setOpen('offer')}>{t('make')}</Button>}
    {talk || <Button look={canBuy ? 'quiet' : 'secondary'} wide onPress={() => setOpen('message')}>{t('message')}</Button>}
    {active && <div className="flex flex-wrap items-center gap-x-6"><BundleButton quiet key={String(bundled)} listingId={listingId} on={bundled}>{t(bundled ? 'removeBundle' : 'addBundle')}</BundleButton>{bundled && <Link href={{ pathname: '/bundle/[username]', params: { username: seller } }} className="font-semibold underline underline-offset-4">{t('seeBundle')}</Link>}</div>}
    <p className="text-sm text-muted">{t(!active ? 'reserved' : canBuy ? 'payOnDelivery' : 'soon')}</p></div>;
}
