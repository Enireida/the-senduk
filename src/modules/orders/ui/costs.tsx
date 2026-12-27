import { useLocale } from 'next-intl';
import { formatMoney, lek } from '@/shared/money';
export function Costs({ rows, total }: { rows: [string, number][]; total: [string, number] }) {
  const locale = useLocale(), money = (n: number) => formatMoney(lek(n), locale);
  return <dl className="grid gap-2">{rows.map(([k, v], i) => <div key={i} className="flex justify-between gap-6"><dt className="min-w-0 break-words text-muted">{k}</dt><dd className="shrink-0">{money(v)}</dd></div>)}<div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-6 border-t-2 border-ink pt-3"><dt className="font-semibold">{total[0]}</dt><dd className="font-display text-2xl font-extrabold">{money(total[1])}</dd></div></dl>;
}
