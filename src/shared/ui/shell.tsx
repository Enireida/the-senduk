'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { getPathname, Link, usePathname, useRouter } from '@/i18n/navigation';
import { brand } from '@/config/brand';
import { Logo } from './brand-marks';
import { buttonClass } from './button-class';
import { HomeIcon, InboxIcon, PersonIcon, SearchIcon, SellIcon } from './icons';

const Dot = ({ text }: { text: string }) => <span className="ml-1.5 inline-block size-2.5 rounded-full bg-pink align-middle ring-2 ring-ink"><span className="sr-only">{text}</span></span>;
type Category = { slug: string; name: string };
/** A plain form, so it also works before the scripts have loaded. The search page has its own, larger field. */
function HeaderSearch({ className }: { className: string }) {
  const t = useTranslations('Search'), locale = useLocale(), router = useRouter();
  return <form role="search" action={getPathname({ href: '/search', locale })} onSubmit={e => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get('q')).trim(); router.push({ pathname: '/search', query: q ? { q } : {} }); }} className={`relative items-center ${className}`}>
    <label htmlFor="site-q" className="sr-only">{t('label')}</label><span className="pointer-events-none absolute left-3.5 text-muted"><SearchIcon size={20} /></span>
    <input id="site-q" name="q" type="search" enterKeyHint="search" autoComplete="off" maxLength={80} placeholder={t('placeholder')} className="min-h-12 w-full rounded-control bg-surface pr-3 pl-11 font-sans text-ink placeholder:text-muted" /></form>;
}
function CategoryNav({ categories }: { categories: Category[] }) {
  const t = useTranslations('Nav'), path = usePathname(), chosen = useSearchParams().get('category');
  return <nav aria-label={t('categories')} className="mx-auto hidden max-w-7xl px-8 lg:block"><ul className="flex gap-8">{[{ slug: '', name: t('all') }, ...categories].map(c => { const on = path === '/search' && (chosen ?? '') === c.slug;
    return <li key={c.slug}><Link href={{ pathname: '/search', query: c.slug ? { category: c.slug } : {} }} aria-current={on ? 'page' : undefined} className={`mb-1 inline-flex min-h-11 items-center border-b-3 font-medium ${on ? 'border-pink' : 'border-transparent hover:border-saffron'}`}>{c.name}</Link></li>; })}</ul></nav>;
}
export function SiteHeader({ categories, signedIn, news = false }: { categories: Category[]; signedIn: boolean; news?: boolean }) {
  const t = useTranslations('Nav'), path = usePathname();
  return <header className="on-ink"><div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4 sm:px-6 lg:h-20 lg:px-8">
    <Link href="/" className="mr-auto text-saffron"><Logo /></Link>{path !== '/search' && <HeaderSearch className="hidden max-w-xl grow lg:flex" />}
    <nav aria-label={t('main')} className="flex items-center gap-7 font-medium lg:ml-auto">
      {signedIn && <Link href="/inbox" className="hidden hover:underline lg:block">{t('inbox')}{news && <Dot text={t('news')} />}</Link>}
      <Link href={signedIn ? '/account' : '/sign-in'} className="py-2 hover:underline">{t(signedIn ? 'account' : 'signIn')}</Link>
      <span className="hidden lg:block"><Link href="/sell" className={buttonClass('pink')}>{t('sellItem')}</Link></span>
    </nav></div>
    {path === '/' && <HeaderSearch className="flex px-4 pb-3 sm:px-6 lg:hidden [&>span]:ml-4 sm:[&>span]:ml-6" />}<Suspense><CategoryNav categories={categories} /></Suspense></header>;
}
export function TabBar({ news = false }: { news?: boolean }) {
  const t = useTranslations('Nav'), path = usePathname();
  const tabs = [['/', HomeIcon, 'home'], ['/search', SearchIcon, 'search'], ['/sell', SellIcon, 'sell'], ['/inbox', InboxIcon, 'inbox'], ['/account', PersonIcon, 'account']] as const;
  return <nav aria-label={t('tabs')} className="fixed inset-x-0 bottom-0 z-10 border-t-2 border-ink bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"><ul className="mx-auto grid max-w-md grid-cols-5">
    {tabs.map(([href, Icon, key]) => { const on = path === href || (key === 'inbox' && (path === '/inbox/[id]' || path === '/notifications')), sell = key === 'sell';
      return <li key={href}><Link href={href} aria-current={on ? 'page' : undefined} className={`flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${sell ? 'bg-cherry text-on-cherry' : on ? 'text-cherry' : 'text-ink'}`}><span className="relative"><Icon />{key === 'inbox' && news && <span className="absolute -top-1 -right-2"><Dot text={t('news')} /></span>}</span>{t(key)}</Link></li>; })}
  </ul></nav>;
}
/** Same page, same filters, other language. */
function LanguageLink() {
  const locale = useLocale(), path = usePathname(), params = useParams(), search = useSearchParams(), other = locale === 'sq' ? 'en' : 'sq', query = Object.fromEntries([...new Set(search.keys())].map(k => [k, search.getAll(k)]));
  // @ts-expect-error The route and its params always belong together here, which the types cannot know.
  return <Link href={{ pathname: path, params, query }} locale={other} hrefLang={other} lang={other} className="py-2.5 underline underline-offset-4">{other === 'en' ? 'English' : 'Shqip'}</Link>;
}
export function SiteFooter() {
  const t = useTranslations('Footer'), tn = useTranslations('Nav');
  return <footer className="on-ink"><div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-4 pt-12 pb-32 sm:px-6 lg:px-8 lg:pb-12"><div className="grid gap-3"><p className="max-w-[4em] font-display text-[clamp(4.5rem,10vw,8.25rem)] leading-[.9] text-saffron">{brand.name}</p><p className="-mt-[.45em] ml-[1.6em] rotate-[-5deg] justify-self-start font-script text-[clamp(2.4rem,5vw,3.9rem)] leading-none text-pink">{t('script')}</p><p>{t('line')}</p></div>
    <nav aria-label={t('links')} className="flex flex-wrap gap-x-7"><Link href="/search" className="py-2.5 underline underline-offset-4">{tn('search')}</Link><Link href="/sell" className="py-2.5 underline underline-offset-4">{tn('sellItem')}</Link><Link href="/how-it-works" className="py-2.5 underline underline-offset-4">{t('how')}</Link><Link href="/terms" className="py-2.5 underline underline-offset-4">{t('terms')}</Link><Link href="/privacy" className="py-2.5 underline underline-offset-4">{t('privacy')}</Link>{brand.email && <a href={`mailto:${brand.email}`} className="py-2.5 underline underline-offset-4">{t('contact')}</a>}<Suspense><LanguageLink /></Suspense></nav></div></footer>;
}
