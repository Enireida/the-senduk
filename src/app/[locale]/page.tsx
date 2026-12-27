import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { categoryLinks, latestListings } from '@/modules/catalog/application/read-listings';
import { ListingRow } from '@/modules/catalog/ui/listing-row';
import { currentUser } from '@/modules/identity';
import { search } from '@/modules/search/application/search';
import { readSearch } from '@/modules/search/domain/filters';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { Stars } from '@/shared/ui/brand-marks';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState } from '@/shared/ui/feedback';

const LOW_PRICE = 5000, ROW = 5;
export default async function Home() {
  const t = await getTranslations('Home'), locale = await getLocale(), db = systemDb(), viewer = (await currentUser()).identity?.id ?? null;
  const [categories, latest, cheap, bridal] = await Promise.all([categoryLinks(db, locale), latestListings(db, viewer, ROW * 2), search(db, viewer, readSearch({ max: String(LOW_PRICE) })), search(db, viewer, readSearch({ category: 'bridal' }))]);
  // Each item once: a row only gets what the rows above it do not show.
  const seen = new Set(latest.map(l => l.id)), fresh = (items: typeof latest) => { const row = items.filter(l => !seen.has(l.id)).slice(0, ROW); row.forEach(l => seen.add(l.id)); return row; }, cheapRow = fresh(cheap.items), bridalRow = fresh(bridal.items);
  return <div className="grid gap-14 lg:gap-20">
    <section className="on-ink bleed relative -mt-6 overflow-hidden lg:-mt-10"><picture><source media="(max-width: 640px)" srcSet="/ui/hero-tel.webp" /><img src="/ui/hero.webp" alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" /></picture><div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-ink/90 via-ink/50 to-ink/10" /><Stars on="hero" />
      <div className="relative mx-auto flex min-h-[min(45rem,130vw)] max-w-7xl flex-col justify-end gap-7 px-4 pt-32 pb-10 sm:px-6 lg:px-8 lg:pb-12">
        <h1 className="text-saffron"><span className="block max-w-[7.2em] text-[clamp(4.4rem,13.5vw,11.5rem)] leading-[.86]">{t('title')}</span> <span className="mt-[.4em] ml-[.1em] lg:mt-[.12em] block origin-bottom-left rotate-[-4deg] font-script text-[clamp(2.5rem,8.6vw,7.25rem)] leading-none whitespace-nowrap text-pink">{t('script')}</span></h1>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4"><div className="flex flex-wrap gap-2.5"><Link href="/search" className={buttonClass('pink')}>{t('browse')}</Link><Link href="/sell" className={buttonClass('accent')}>{t('cta')}</Link></div><p className="max-w-[36ch] text-lg leading-snug font-medium">{t('text')}</p></div></div></section>
    <section className="grid gap-5"><h2 className="text-2xl lg:text-3xl">{t('categories')}</h2><ul className="grid grid-cols-3 gap-3 lg:grid-cols-6 lg:gap-5">
      {categories.map((c, i) => <li key={c.slug} className={`min-w-0 ${i % 2 ? 'lg:rotate-1' : 'lg:rotate-[-1.200deg]'}`}><Link href={{ pathname: '/search', query: { category: c.slug } }} className="grid h-full content-start gap-2 bg-surface p-1.5 pb-2.5 text-center shadow-sheet lg:p-2.5 lg:pb-3">
        <Image src={`/categories/${c.slug}.webp`} width={600} height={800} alt="" sizes="(min-width: 1024px) 16vw, 30vw" className="aspect-3/4 w-full object-cover" /><span className="font-display text-sm leading-tight break-words sm:text-lg lg:text-xl">{c.name}</span></Link></li>)}</ul></section>
    {latest.length ? <ListingRow title={t('latest')} items={latest} more={{ href: '/search', text: t('seeAll') }} preload={2} /> : <EmptyState title={t('emptyTitle')} text={t('emptyText')} action={<Link href="/sell" className={buttonClass()}>{t('cta')}</Link>} />}
    <ListingRow title={t('under', { price: formatMoney(lek(LOW_PRICE), locale) })} items={cheapRow} more={{ href: { pathname: '/search', query: { max: String(LOW_PRICE) } }, text: t('seeAll') }} />
    <ListingRow title={t('bridal')} items={bridalRow} more={{ href: { pathname: '/search', query: { category: 'bridal' } }, text: t('seeAll') }} />
    <section className="bleed grain-pink relative -mb-16 overflow-hidden"><Stars on="band" /><div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-x-12 gap-y-6 px-4 pt-16 sm:px-6 lg:px-8"><h2 className="max-w-[7em] rotate-[-4deg] pb-[.3em] font-script text-[clamp(3.6rem,9vw,7.6rem)] leading-none text-cherry">{t('sellTitle')}</h2>
      <div className="grid max-w-85 justify-items-start gap-4"><p className="text-xl leading-snug font-semibold">{t('sellText')}</p><Link href="/sell" className={buttonClass()}>{t('cta')}</Link></div></div><Image src="/ui/stenda.webp" alt="" width={1600} height={700} sizes="100vw" className="mt-4 h-[clamp(12rem,32vw,27rem)] w-full object-cover" /></section>
  </div>;
}
