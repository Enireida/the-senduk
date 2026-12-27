import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { formOptions } from '@/modules/catalog/application/read-listings';
import { ListingCard } from '@/modules/catalog/ui/listing-card';
import { currentUser } from '@/modules/identity';
import { search as runSearch } from '@/modules/search/application/search';
import { countFilters, MAX_PAGE, PAGE_SIZE, type RawQuery, readSearch, toQuery } from '@/modules/search/domain/filters';
import { SearchView } from '@/modules/search/ui/search-view';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { allow } from '@/shared/rate-limit';
import { clientIp } from '@/shared/rate-limit/client-ip';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState, Notice } from '@/shared/ui/feedback';

type Props = { searchParams: Promise<RawQuery> };
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> { const { q } = readSearch(await searchParams), t = await getTranslations('Search'); return { title: q ? t('titleFor', { q }) : t('title') }; }
export default async function Page({ searchParams }: Props) {
  const search = readSearch(await searchParams), db = systemDb(), t = await getTranslations('Search'), locale = await getLocale(), { identity } = await currentUser();
  const [allowed, options] = await Promise.all([clientIp().then(ip => allow(db, `search:ip:${ip}`, 240, 60)), formOptions(db, locale)]);
  const found = allowed ? await runSearch(db, identity?.id ?? null, search) : null, money = (n: number | null) => (n === null ? null : formatMoney(lek(n), locale));
  const pages = found ? Math.min(Math.ceil(found.total / PAGE_SIZE), MAX_PAGE) : 0, page = (n: number) => ({ pathname: '/search' as const, query: toQuery({ ...search, page: n }) });
  return <SearchView search={search} options={options} prices={{ min: money(search.min), max: money(search.max) }} count={found && (found.match === 'close' ? t('closeCount', { n: found.total }) : t('count', { n: found.total }))}>
    {!found ? <Notice tone="error">{t('tooMany')}</Notice>
      : !found.total && !search.q && !countFilters(search) ? <EmptyState title={t('emptyShop')} text={t('emptyShopText')} action={<Link href="/sell" className={buttonClass()}>{t('sell')}</Link>} />
      : !found.total ? <EmptyState title={search.q ? t('emptyFor', { q: search.q }) : t('empty')} text={t(countFilters(search) ? 'emptyFilters' : 'emptyWords')} action={<Link href={{ pathname: '/search', query: countFilters(search) ? toQuery(readSearch({ q: search.q })) : {} }} className={buttonClass('secondary')}>{t(countFilters(search) ? 'clear' : 'all')}</Link>} />
      : !found.items.length ? <EmptyState title={t('pastEnd')} text={t('pastEndText')} action={<Link href={page(1)} className={buttonClass('secondary')}>{t('firstPage')}</Link>} />
      : <div className="grid gap-10">{found.match === 'close' && <Notice tone="info">{t('notExact', { q: search.q })}</Notice>}
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">{found.items.map((l, i) => <ListingCard key={l.id} listing={l} preload={i < 2} />)}</div>
        {pages > 1 && <nav aria-label={t('pages')} className="flex items-center justify-between gap-4 border-t border-line pt-5">
          <span className="min-w-28">{search.page > 1 && <Link href={page(search.page - 1)} rel="prev" className={buttonClass('secondary')}>{t('previous')}</Link>}</span><p className="text-center font-type">{t('pageOf', { page: search.page, pages })}</p>
          <span className="min-w-28 text-right">{search.page < pages && <Link href={page(search.page + 1)} rel="next" className={buttonClass('secondary')}>{t('next')}</Link>}</span></nav>}</div>}
  </SearchView>;
}
