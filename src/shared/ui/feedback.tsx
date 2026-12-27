import type { ReactNode } from 'react';
import { AlertIcon, CheckIcon } from './icons';
export function Notice({ tone, children }: { tone: 'success' | 'error' | 'info'; children: ReactNode }) {
  const c = { success: 'border-green bg-surface', error: 'border-cherry bg-surface', info: 'border-transparent bg-wash' }[tone];
  return <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 border-2 px-4 py-3 shadow-sheet ${c}`}>
    {tone !== 'info' && <span className={tone === 'success' ? 'text-green' : 'text-cherry'}>{tone === 'success' ? <CheckIcon /> : <AlertIcon />}</span>}<div>{children}</div></div>;
}
export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return <div className="grid max-w-md justify-items-start gap-3 py-12"><h2 className="text-2xl">{title}</h2><p className="text-muted">{text}</p>{action}</div>;
}
export const CardSkeleton = () => <div aria-hidden="true"><div className="aspect-3/4 rounded-photo bg-wash" /><div className="mt-3 h-5 w-24 bg-line" /><div className="mt-2 h-4 w-full bg-line" /></div>;
export function Tag({ children, tone = 'saffron' }: { children: ReactNode; tone?: 'saffron' | 'ink' }) {
  return <span className={`inline-block px-2.5 py-1 text-sm ${tone === 'saffron' ? 'bg-saffron font-semibold text-on-saffron' : 'rotate-[-3deg] border-2 border-cherry bg-surface pb-0.5 font-type text-base text-cherry'}`}>{children}</span>;
}
