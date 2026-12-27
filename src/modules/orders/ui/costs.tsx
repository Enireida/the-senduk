import { useLocale } from 'next-intl';
import { formatMoney, lek } from '@/shared/money';
import { Leader, TornSheet } from '@/shared/ui/sheet';
/** An order slip, not a tax receipt. */
export function Costs({ rows, total }: { rows: [string, number][]; total: [string, number] }) {
  const locale = useLocale(), money = (n: number) => formatMoney(lek(n), locale);
  return <TornSheet><dl className="grid gap-2.5 font-type leading-snug">{rows.map(([k, v], i) => <Leader key={i} name={k}>{money(v)}</Leader>)}<div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t-2 border-dashed border-ink pt-4"><dt>{total[0]}</dt><dd className="font-display text-3xl">{money(total[1])}</dd></div></dl></TornSheet>;
}
