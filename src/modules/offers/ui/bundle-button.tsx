'use client';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { Button } from '@/shared/ui/button';
import { bundleAction, type OfferError } from './actions';
export function BundleButton({ listingId, on, children, label, quiet = on }: { quiet?: boolean; listingId: string; on: boolean; children: string; label?: string }) {
  const t = useTranslations('DealErrors'), [problem, setProblem] = useState<OfferError | null>(null), [pending, start] = useTransition();
  return <div className="grid justify-items-start gap-1"><Button look={quiet ? 'quiet' : 'secondary'} aria-label={label} isDisabled={pending} onPress={() => start(async () => { const r = await bundleAction(listingId, !on); setProblem(r === 'done' ? null : r); })}>{children}</Button>{problem && <p role="alert" className="text-sm font-medium text-cherry">{t(problem)}</p>}</div>;
}
