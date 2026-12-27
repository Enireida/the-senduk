import type { Metadata, Viewport } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { brand } from '@/config/brand';
import { routing } from '@/i18n/routing';
import { categoryLinks } from '@/modules/catalog/application/read-listings';
import { currentUser } from '@/modules/identity';
import { dealNews } from '@/modules/offers';
import { systemDb } from '@/shared/db/server';
import { SiteFooter, SiteHeader, TabBar } from '@/shared/ui/shell';

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };
export const viewport: Viewport = { themeColor: '#2a1220' };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'Meta' });
  return { title: { default: `${brand.name}: ${t('tagline')}`, template: `%s | ${brand.name}` }, description: t('description'), robots: { index: false } };
}
export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { identity, member } = await currentUser(), news = !!member && (await dealNews(member.id)).any, t = await getTranslations({ locale, namespace: 'Nav' }), categories = await categoryLinks(systemDb(), locale);
  return <html lang={locale}><body className="flex min-h-dvh flex-col"><NextIntlClientProvider>
    <a href="#main" className="absolute -top-20 left-3 z-20 bg-ink px-4 py-3 text-paper focus:top-3">{t('skip')}</a>
    <SiteHeader categories={categories} signedIn={!!identity} news={news} /><div className="@container flex grow flex-col"><main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl grow px-4 pt-6 pb-16 outline-none sm:px-6 lg:px-8 lg:pt-10">{children}</main></div><SiteFooter /><TabBar news={news} />
  </NextIntlClientProvider></body></html>;
}
