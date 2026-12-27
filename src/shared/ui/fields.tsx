'use client';
import { Checkbox as AriaCheckbox, FieldError, Input, Label, Text, TextArea, TextField as AriaTextField, type TextFieldProps } from 'react-aria-components';
import { type ReactNode, useId } from 'react';
import { AlertIcon, CheckIcon, ChevronIcon } from './icons';

const control = 'w-full min-h-12 rounded-control border-2 border-control bg-surface px-3.5 py-2.5 text-ink placeholder:text-muted data-[invalid]:border-cherry data-[invalid]:shadow-[0_0_0_1px_var(--cherry)]';
const errorClass = 'flex items-center gap-1.5 text-sm font-medium text-cherry';

type Props = Omit<TextFieldProps, 'className' | 'children' | 'isInvalid'> & { label: string; hint?: string; error?: string; placeholder?: string; multiline?: boolean };
export function TextField({ label, hint, error, placeholder, multiline, ...props }: Props) {
  return <AriaTextField {...props} isInvalid={!!error} validationBehavior="aria" className="grid content-start gap-1.5">
    <Label className="font-semibold">{label}</Label>
    {multiline ? <TextArea placeholder={placeholder} rows={4} className={control} /> : <Input placeholder={placeholder} className={control} />}
    {hint && !error && <Text slot="description" className="text-sm text-muted">{hint}</Text>}
    <FieldError className={errorClass}><AlertIcon size={16} />{error}</FieldError>
  </AriaTextField>;
}
type Option = { value: string; label: string };
/** A native select on purpose: phones show their own fast picker. */
export function SelectField({ label, name, options = [], groups = [], defaultValue = '', placeholder, error, onChange }: { label: string; name: string; options?: readonly Option[]; groups?: readonly { label: string; options: readonly Option[] }[]; defaultValue?: string; placeholder?: string; error?: string; onChange?: (value: string) => void }) {
  const id = useId();
  return <div className="grid gap-1.5"><label htmlFor={id} className="font-semibold">{label}</label>
    <div className="relative"><select key={defaultValue} id={id} name={name} defaultValue={defaultValue} onChange={onChange && (e => onChange(e.target.value))} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} className={`${control} appearance-none pr-11 aria-invalid:border-cherry aria-invalid:shadow-[0_0_0_1px_var(--cherry)]`}>
      {placeholder && <option value="" disabled>{placeholder}</option>}{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      {groups.map(g => <optgroup key={g.label} label={g.label}>{g.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>)}
    </select><span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center"><ChevronIcon size={20} /></span></div>
    {error && <p id={`${id}-e`} className={errorClass}><AlertIcon size={16} />{error}</p>}</div>;
}
export function Checkbox({ children, error, name }: { children: ReactNode; error?: string; name: string }) {
  return <div className="grid gap-1.5"><AriaCheckbox name={name} value="on" isInvalid={!!error} className="group flex cursor-pointer items-start gap-3">
    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-control border-2 border-control bg-surface text-transparent group-data-[selected]:border-cherry group-data-[selected]:bg-cherry group-data-[selected]:text-on-cherry group-data-[focus-visible]:outline-3 group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-ink"><CheckIcon size={16} /></span><span>{children}</span>
  </AriaCheckbox>{error && <p className={errorClass}><AlertIcon size={16} />{error}</p>}</div>;
}
