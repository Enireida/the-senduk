import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { isStaff, requireMember } from '@/modules/identity/access';
import { balances } from '@/modules/ledger/application/ledger';
import { openParcels } from '@/modules/orders/application/delivery';
import { mockSettlementFile, openRows } from '@/modules/orders/application/settlements';
import { rowAction } from '@/modules/orders/ui/actions';
import { ImportForm, ScanForm } from '@/modules/orders/ui/operations-forms';
import { courier } from '@/modules/shipping';
import type { Difference } from '@/modules/shipping/domain/settlement';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { Button } from '@/shared/ui/button';
import { EmptyState, Notice } from '@/shared/ui/feedback';
import { TextField } from '@/shared/ui/fields';
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Operations'))('title') });
export default async function Page() {
  const member = await requireMember(), by = courier();
  if (!isStaff(member) || !by) notFound();
  const db = systemDb(), t = await getTranslations('Operations'), to = await getTranslations('Order'), locale = await getLocale(), money = (n: number) => formatMoney(lek(n), locale);
  const [parcels, rows, books, sample] = await Promise.all([openParcels(db, member.id), openRows(db, member.id), balances(db), by.id === 'mock' ? mockSettlementFile(db) : '']);
  const place = (a: Record<string, string> | null) => a && [a.fullName, a.phone, a.street, a.landmark, a.locality, a.municipality].filter((x, i, all) => x && all.indexOf(x) === i).join(', ');
  return <div className="mx-auto grid max-w-4xl gap-12 pt-4"><header className="grid gap-4"><h1 className="text-4xl">{t('title')}</h1>{by.id === 'mock' && <Notice tone="info">{t('mock')}</Notice>}</header>
    <section className="grid gap-4"><h2 className="text-2xl">{t('parcels')}</h2>{parcels.length ? <ul className="grid gap-4">{parcels.map(p => <li key={p.trackingCode} className="grid gap-4 rounded-photo bg-surface p-4 md:grid-cols-2"><div className="grid min-w-0 content-start gap-1"><h3 className="font-sans text-lg font-semibold tracking-normal break-all">{p.trackingCode}</h3><p className="font-semibold">{to(`status.${p.status}`)}, {money(p.total)}</p><p className="text-sm break-words text-muted">{t('pickupFrom')}: {place(p.pickup)}</p><p className="text-sm break-words text-muted">{t('deliverTo')}: {place(p.address)}</p></div><ScanForm trackingCode={p.trackingCode} status={p.status} total={p.total} /></li>)}</ul> : <EmptyState title={t('noParcels')} text={t('noParcelsText')} />}</section>
    <section className="grid gap-4"><div><h2 className="text-2xl">{t('settlement')}</h2><p className="mt-1 text-muted">{t('settlementText')}</p></div><ImportForm sample={sample} today={new Date().toISOString().slice(0, 10)} /></section>
    <section className="grid gap-4"><h2 className="text-2xl">{t('differences')}</h2>{rows.length ? <ul className="grid gap-4">{rows.map(({ row: r, total, items, commission, fee }) => <li key={r.id} className="grid gap-4 rounded-photo bg-surface p-4 md:grid-cols-2"><div className="grid min-w-0 content-start gap-1"><h3 className="font-sans text-lg font-semibold tracking-normal break-all">{r.trackingCode}</h3><p className="font-semibold text-cherry">{t(`difference.${r.note as Difference}`)}</p><p className="text-sm">{t('line', { collected: money(r.collected), seller: money(r.paidToSeller), platform: money(r.paidToPlatform) })}</p>{total !== null && <p className="text-sm text-muted">{t('expected', { collected: money(total), seller: money(items! - commission!), platform: money(fee! + commission!) })}</p>}</div>
      <form action={rowAction.bind(null, r.id)} className="grid gap-3"><TextField name="note" label={t('note')} hint={t('closeHint')} maxLength={300} /><div className="flex flex-wrap gap-x-5 gap-y-2"><Button type="submit" name="kind" value="close" look="secondary">{t('close')}</Button><Button type="submit" name="kind" value="check" look="quiet">{t('check')}</Button></div></form></li>)}</ul> : <p className="text-muted">{t('noDifferences')}</p>}</section>
    <section className="grid gap-4"><div><h2 className="text-2xl">{t('books')}</h2><p className="mt-1 text-muted">{t('booksText')}</p></div>{books.length ? <dl className="grid max-w-lg">{books.map(b => <div key={b.account} className="flex justify-between gap-4 border-t border-line py-2"><dt className="break-all">{b.account}</dt><dd className="shrink-0 font-semibold">{b.balance < 0 ? `−${money(-b.balance)}` : money(b.balance)}</dd></div>)}</dl> : <p className="text-muted">{t('noBooks')}</p>}</section></div>;
}
