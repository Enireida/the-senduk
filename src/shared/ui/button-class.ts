import { cx } from './cx';
export type ButtonLook = 'primary' | 'accent' | 'pink' | 'secondary' | 'quiet';
const looks: Record<ButtonLook, string> = {
  primary: 'sewn [--cloth:var(--cherry)] [--thread:#fff] [--seam:rgb(255_255_255/.75)]',
  accent: 'sewn [--cloth:var(--cream)] [--thread:var(--ink)] [--seam:rgb(42_18_32/.55)]',
  pink: 'sewn [--cloth:var(--pink)] [--thread:var(--ink)] [--seam:rgb(42_18_32/.6)]',
  secondary: 'sewn [--cloth:var(--surface)] [--thread:var(--ink)] [--seam:rgb(42_18_32/.5)]',
  quiet: 'text-ink underline underline-offset-4 decoration-1 hover:decoration-2'
};
/** Shared by real buttons and by links that look like buttons. */
export const buttonClass = (look: ButtonLook = 'primary', wide = false) =>
  cx('inline-flex min-h-11.5 cursor-pointer items-center justify-center gap-2 py-1.5 text-center font-semibold no-underline disabled:cursor-default disabled:opacity-60', look === 'quiet' ? 'px-1 -mx-1' : 'px-5 hover:brightness-105 pressed:brightness-90', looks[look], wide && (look === 'quiet' ? 'w-full' : 'sewn-wide'));
