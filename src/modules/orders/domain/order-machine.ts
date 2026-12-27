/** The only description of how an order may move. Pure: no database, no clock. Disputes, refunds and cards join in phases 6 and 7. */
export const orderStatuses = ['DRAFT', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT', 'CONFIRMED', 'EXPIRED', 'READY_TO_SHIP', 'IN_TRANSIT', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUSED', 'LOST', 'RETURNING', 'RETURNED', 'DISPUTED', 'REFUNDED'] as const;
export type OrderStatus = (typeof orderStatuses)[number];
export type Actor = 'buyer' | 'seller' | 'courier' | 'agent' | 'system';
export const cancelReasons = { buyer: ['changed_mind', 'mistake', 'other'], seller: ['not_available', 'damaged', 'other'] } as const;
export const refuseReasons = ['changed_mind', 'not_home', 'not_as_described', 'other'] as const;
export type Reason = (typeof cancelReasons)['buyer' | 'seller'][number] | (typeof refuseReasons)[number] | 'deadline';
export type OrderEvent =
  | { type: 'place' } | { type: 'confirm'; codeValid: boolean } | { type: 'expire' } | { type: 'cancel'; reason: Reason } | { type: 'label' } | { type: 'pickup' }
  | { type: 'deliver'; collected: number } | { type: 'refuse'; reason: Reason } | { type: 'lose' } | { type: 'return_start' } | { type: 'return_done' } | { type: 'complete' };
export type OrderProblem = 'closed' | 'not_allowed' | 'too_early' | 'too_late' | 'wrong_code' | 'wrong_amount';
export type Timing = { reservationMinutes: number; dispatchDays: number; disputeHours: number };

const rules: Record<OrderEvent['type'], { from: OrderStatus[]; to: OrderStatus; by: Actor[] }[]> = {
  place: [{ from: ['DRAFT'], to: 'AWAITING_CONFIRMATION', by: ['buyer'] }],
  confirm: [{ from: ['AWAITING_CONFIRMATION'], to: 'CONFIRMED', by: ['buyer'] }],
  expire: [{ from: ['AWAITING_CONFIRMATION', 'AWAITING_PAYMENT'], to: 'EXPIRED', by: ['system'] }],
  cancel: [{ from: ['AWAITING_CONFIRMATION', 'AWAITING_PAYMENT'], to: 'CANCELLED', by: ['buyer'] }, { from: ['CONFIRMED', 'READY_TO_SHIP'], to: 'CANCELLED', by: ['buyer', 'seller', 'agent', 'system'] }],
  label: [{ from: ['CONFIRMED'], to: 'READY_TO_SHIP', by: ['seller'] }],
  pickup: [{ from: ['READY_TO_SHIP'], to: 'IN_TRANSIT', by: ['courier'] }],
  deliver: [{ from: ['IN_TRANSIT'], to: 'DELIVERED', by: ['courier'] }],
  refuse: [{ from: ['IN_TRANSIT'], to: 'REFUSED', by: ['courier'] }],
  lose: [{ from: ['IN_TRANSIT'], to: 'LOST', by: ['courier', 'agent'] }],
  return_start: [{ from: ['REFUSED'], to: 'RETURNING', by: ['courier'] }],
  return_done: [{ from: ['RETURNING'], to: 'RETURNED', by: ['courier'] }],
  complete: [{ from: ['DELIVERED'], to: 'COMPLETED', by: ['buyer', 'system'] }]
};
export type Move = { to: OrderStatus; deadline: Date | null };
export function transition(o: { status: OrderStatus; total: number; deadlineAt: Date | null }, event: OrderEvent, actor: Actor, now: Date, timing: Timing): Move | { problem: OrderProblem } {
  const rule = rules[event.type].find(r => r.from.includes(o.status)), over = !!o.deadlineAt && o.deadlineAt <= now;
  if (!rule) return { problem: 'closed' };
  if (!rule.by.includes(actor)) return { problem: 'not_allowed' };
  if (actor === 'system' && !over) return { problem: 'too_early' };
  if ((event.type === 'confirm' || event.type === 'label') && over) return { problem: 'too_late' };
  if (event.type === 'confirm' && !event.codeValid) return { problem: 'wrong_code' };
  if (event.type === 'deliver' && event.collected !== o.total) return { problem: 'wrong_amount' };
  return { to: rule.to, deadline: deadlineFor(rule.to, o.deadlineAt, now, timing) };
}
const MINUTE = 60_000, HOUR = 60 * MINUTE;
function deadlineFor(to: OrderStatus, current: Date | null, now: Date, t: Timing): Date | null {
  if (to === 'AWAITING_CONFIRMATION') return new Date(now.getTime() + t.reservationMinutes * MINUTE);
  if (to === 'CONFIRMED') return new Date(now.getTime() + t.dispatchDays * 24 * HOUR);
  if (to === 'READY_TO_SHIP') return current; // printing a label does not buy more time
  return to === 'DELIVERED' ? new Date(now.getTime() + t.disputeHours * HOUR) : null;
}
/** What the system does by itself when the time of a status is over. */
export const whenOver = (s: OrderStatus): OrderEvent | null =>
  s === 'AWAITING_CONFIRMATION' || s === 'AWAITING_PAYMENT' ? { type: 'expire' } : s === 'CONFIRMED' || s === 'READY_TO_SHIP' ? { type: 'cancel', reason: 'deadline' } : s === 'DELIVERED' ? { type: 'complete' } : null;
/** Where the items go. An item comes back on sale by itself only when the seller surely still has it, unchanged. */
export function itemsAfter(to: OrderStatus, actor: Actor): 'active' | 'hidden' | 'sold' | null {
  if (to === 'EXPIRED') return 'active';
  if (to === 'CANCELLED') return actor === 'buyer' ? 'active' : 'hidden';
  if (to === 'RETURNED') return 'hidden';
  return to === 'COMPLETED' || to === 'LOST' ? 'sold' : null; // lost: gone for good, the seller has a claim instead
}
/** A lost item stays tied to its order: it cannot be sold twice. */
export const freesItems = (to: OrderStatus) => to === 'EXPIRED' || to === 'CANCELLED' || to === 'RETURNED';

/** Shares an agreed total over the items in proportion to their prices, in whole lek, with nothing lost to rounding. */
export function splitTotal(total: number, prices: number[]): number[] {
  const sum = prices.reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(total) || total < prices.length || sum <= 0) throw new RangeError('Cannot split');
  const parts = prices.map(p => Math.max(1, Math.floor((total * p) / sum)));
  for (let left = total - parts.reduce((a, b) => a + b, 0), i = 0; left !== 0; i = (i + 1) % parts.length) { const step = left > 0 ? 1 : parts[i]! > 1 ? -1 : 0; parts[i]! += step; left -= step; }
  return parts;
}
