import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { how, privacy, terms, type Facts } from '@/content/info';
import { minPrice } from '@/modules/catalog/application/manage-listing';
import { feeRules } from '@/modules/offers/application/bundles';
import { OFFER_HOURS } from '@/modules/offers/domain/offer';
import { timing } from '@/modules/orders/application/move';
import { systemDb } from '@/shared/db/server';
import { buyerFee, formatMoney, lek } from '@/shared/money';
import { Notice } from '@/shared/ui/feedback';
import { Card } from '@/shared/ui/sheet';

const pages = { how, terms, privacy }, EXAMPLE = 5000;
/** Numbers come from the settings, so these pages cannot promise something else than the checkout does. */
async function load(page: keyof typeof pages) {
  const locale = await getLocale(), db = systemDb(), [fee, least, time] = await Promise.all([feeRules(db), minPrice(db), db.transaction(timing)]), money = (n: number) => formatMoney(lek(n), locale);
  const facts: Facts = { fixedFee: money(fee.fixed), percent: `${String(fee.bps / 100).replace('.', locale === 'sq' ? ',' : '.')}%`, examplePrice: money(EXAMPLE), exampleFee: money(buyerFee(EXAMPLE, fee)), minPrice: money(least), offerHours: OFFER_HOURS, ...time };
  return pages[page][locale](facts);
}
export const infoTitle = (page: keyof typeof pages) => async (): Promise<Metadata> => ({ title: (await load(page)).title });
export async function InfoPage({ page }: { page: keyof typeof pages }) {
  const { title, intro, sections } = await load(page), t = await getTranslations('Info');
  return <div className="mx-auto grid max-w-3xl gap-7 pt-4"><header className="grid gap-3"><h1 className="text-4xl sm:text-5xl">{title}</h1><p className="text-lg">{intro}</p></header>
    {/* Remove the first notice only when a real courier is connected, the second when a lawyer has approved the text. */}
    <Notice tone="info">{t(page === 'how' ? 'notYet' : 'draft')}</Notice>
    <Card className="grid gap-8">{sections.map(s => <section key={s.title} className="grid gap-3"><h2 className="text-2xl">{s.title}</h2>
      {s.list ? <ol className="grid list-decimal gap-2.5 pl-6 marker:font-display">{s.text.map(p => <li key={p} className="pl-1.5">{p}</li>)}</ol> : s.text.map(p => <p key={p}>{p}</p>)}</section>)}</Card></div>;
}
