import { type ReactNode, useId } from 'react';
import { AlertIcon } from './icons';
/** Native radios and checkboxes under our own look, so keyboard and screen readers work without extra code. */
export function Choices({ legend, hint, name, type = 'radio', options, defaultValue = [], error, columns = 'sm:grid-cols-3', plain = false, onChange }: { legend: string; hint?: string; name: string; type?: 'radio' | 'checkbox'; options: readonly { value: string; label: string; text?: string; mark?: ReactNode }[]; defaultValue?: readonly string[]; error?: string; columns?: string; plain?: boolean; onChange?: (value: string) => void }) {
  const id = useId();
  return <fieldset aria-describedby={error ? `${id}-e` : hint ? `${id}-h` : undefined} data-error={error ? '' : undefined} className="min-w-0">
    <legend className="mb-1.5 font-display text-lg">{legend}</legend>{hint && <p id={`${id}-h`} className="mb-2 text-sm text-muted">{hint}</p>}
    <div className={`grid ${plain ? 'gap-x-4' : 'gap-2'} ${columns}`}>{options.map(o => <label key={o.value} className={`flex cursor-pointer items-center gap-2.5 rounded-control has-checked:font-semibold ${plain ? 'min-h-11 lg:min-h-9' : 'min-h-12 border-2 bg-surface px-3.5 py-2 has-checked:border-cherry has-checked:shadow-[inset_0_0_0_1px_var(--cherry)]'} has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${error ? 'border-cherry' : 'border-control'}`}>
      <input type={type} name={name} value={o.value} defaultChecked={defaultValue.includes(o.value)} onChange={onChange && (() => onChange(o.value))} className="size-4 shrink-0 accent-cherry outline-none" />{o.mark}<span className="min-w-0"><span className="block leading-snug">{o.label}</span>{o.text && <span className="block text-sm leading-snug text-muted">{o.text}</span>}</span></label>)}</div>
    {error && <p id={`${id}-e`} className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-cherry"><AlertIcon size={16} />{error}</p>}
  </fieldset>;
}
