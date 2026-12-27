'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { Logo } from './brand-marks';
import { buttonClass } from './button-class';
import { HomeIcon, InboxIcon, PersonIcon, SearchIcon, SellIcon } from './icons';

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations('Nav');
  return <header className="border-b border-line bg-surface"><div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4 sm:px-6 lg:px-8">
    <Link href="/" className="mr-auto"><Logo /></Link>
    <nav aria-label={t('main')} className="flex items-center gap-7 font-medium">
      <Link href="/search" className="hidden hover:underline lg:block">{t('search')}</Link>
      {signedIn && <Link href="/inbox" className="hidden hover:underline lg:block">{t('inbox')}</Link>}
      <Link href={signedIn ? '/account' : '/sign-in'} className="py-2 hover:underline">{t(signedIn ? 'account' : 'signIn')}</Link>
      <span className="hidden lg:block"><Link href="/sell" className={buttonClass()}>{t('sellItem')}</Link></span>
    </nav></div></header>;
}
export function TabBar() {
  const t = useTranslations('Nav'), path = usePathname();
  const tabs = [['/', HomeIcon, 'home'], ['/search', SearchIcon, 'search'], ['/sell', SellIcon, 'sell'], ['/inbox', InboxIcon, 'inbox'], ['/account', PersonIcon, 'account']] as const;
  return <nav aria-label={t('tabs')} className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"><ul className="mx-auto grid max-w-md grid-cols-5">
    {tabs.map(([href, Icon, key]) => { const on = path === href, sell = key === 'sell';
      return <li key={href}><Link href={href} aria-current={on ? 'page' : undefined} className={`flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${sell ? 'bg-cherry text-on-cherry' : on ? 'text-cherry' : 'text-muted'}`}><Icon />{t(key)}</Link></li>; })}
  </ul></nav>;
}
/** Same page, same filters, other language. */
function LanguageLink() {
  const locale = useLocale(), path = usePathname(), params = useParams(), search = useSearchParams(), other = locale === 'sq' ? 'en' : 'sq', query = Object.fromEntries([...new Set(search.keys())].map(k => [k, search.getAll(k)]));
  // @ts-expect-error The route and its params always belong together here, which the types cannot know.
  return <Link href={{ pathname: path, params, query }} locale={other} hrefLang={other} lang={other} className="font-semibold text-ink underline underline-offset-4">{other === 'en' ? 'English' : 'Shqip'}</Link>;
}
export function SiteFooter() {
  const t = useTranslations('Footer');
  return <footer className="border-t border-line"><div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-4 px-4 py-8 text-sm text-muted sm:px-6 lg:px-8"><p>{t('line')}</p>
    <Suspense><LanguageLink /></Suspense></div></footer>;
}
