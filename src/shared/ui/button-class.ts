import { cx } from './cx';
export type ButtonLook = 'primary' | 'accent' | 'secondary' | 'quiet';
const looks: Record<ButtonLook, string> = {
  primary: 'bg-cherry text-on-cherry hover:brightness-110 pressed:brightness-90',
  accent: 'bg-saffron text-on-saffron hover:brightness-105', // on brand-coloured areas
  secondary: 'border-2 border-ink text-ink hover:bg-ink hover:text-paper',
  quiet: 'text-ink underline underline-offset-4 decoration-control hover:decoration-ink'
};
/** Shared by real buttons and by links that look like buttons. */
export const buttonClass = (look: ButtonLook = 'primary', wide = false) =>
  cx('inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control py-2.5 text-center font-semibold no-underline disabled:cursor-default disabled:opacity-60', look === 'quiet' ? 'px-1 -mx-1' : 'px-5', looks[look], wide && 'w-full');
