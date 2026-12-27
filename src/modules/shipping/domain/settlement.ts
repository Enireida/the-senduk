/** Our own file format until the courier gives us theirs: tracking_code;collected;paid_to_seller;paid_to_platform, whole lek. */
export type SettlementLine = { trackingCode: string; collected: number; paidToSeller: number; paidToPlatform: number };
export const settlementHeader = 'tracking_code;collected;paid_to_seller;paid_to_platform';
export function readSettlement(text: string): { lines: SettlementLine[] } | { badLines: number[] } {
  const rows = text.replace(/^\uFEFF/, '').split(/\r?\n/).map((raw, i) => ({ raw: raw.trim(), n: i + 1 })).filter(r => r.raw), lines: SettlementLine[] = [], bad: number[] = [], seen = new Set<string>();
  if (rows[0]?.raw.toLowerCase().replace(/\s/g, '') !== settlementHeader || rows.length < 2 || rows.length > 5001) return { badLines: [rows[0]?.n ?? 1] };
  for (const { raw, n } of rows.slice(1)) {
    const cells = raw.split(';').map(c => c.trim()), code = cells[0]!, [collected, paidToSeller, paidToPlatform] = cells.slice(1).map(c => (/^\d{1,9}$/.test(c) ? Number(c) : NaN)) as [number, number, number];
    if (cells.length !== 4 || !/^[\w-]{3,40}$/.test(code) || seen.has(code) || [collected, paidToSeller, paidToPlatform].some(Number.isNaN)) bad.push(n);
    else { seen.add(code); lines.push({ trackingCode: code, collected, paidToSeller, paidToPlatform }); }
  }
  return bad.length ? { badLines: bad } : { lines };
}
export type Expected = { status: string; total: number; seller: number; platform: number; paid: boolean };
export const differences = ['unknown_parcel', 'already_paid', 'not_completed', 'collected', 'seller', 'platform'] as const;
export type Difference = (typeof differences)[number];
/** Null means every number agrees and the sale is final. */
export function compare(line: SettlementLine, e: Expected | null): Difference | null {
  if (!e) return 'unknown_parcel';
  if (e.paid) return 'already_paid';
  if (e.status !== 'COMPLETED') return 'not_completed';
  return line.collected !== e.total ? 'collected' : line.paidToSeller !== e.seller ? 'seller' : line.paidToPlatform !== e.platform ? 'platform' : null;
}
