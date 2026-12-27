'use client';
import type { FeeRules } from '@/shared/money';
import { offerAction } from './actions';
import { AmountForm } from './amount-form';
export const BundleOffer = ({ ids, ...rest }: { ids: string[]; asking: number; minimum: number; fee: FeeRules }) => <AmountForm {...rest} onSend={amount => offerAction(ids, amount)} />;
