import { describe, expect, it } from 'vitest';
import { delivered, completed, lost, settled, unpaidTrip } from '@/modules/ledger/domain/postings';
import { compare, readSettlement } from '@/modules/shipping/domain/settlement';
import { readAddress } from './address';
import { type Actor, freesItems, itemsAfter, type OrderEvent, orderStatuses, splitTotal, transition, whenOver } from './order-machine';

const now = new Date('2026-12-27T12:00:00Z'), later = new Date(now.getTime() + 1), t = { reservationMinutes: 30, dispatchDays: 3, disputeHours: 48 };
const events: OrderEvent[] = [{ type: 'place' }, { type: 'confirm', codeValid: true }, { type: 'expire' }, { type: 'cancel', reason: 'other' }, { type: 'label' }, { type: 'pickup' }, { type: 'deliver', collected: 100 }, { type: 'refuse', reason: 'other' }, { type: 'lose' }, { type: 'return_start' }, { type: 'return_done' }, { type: 'complete' }];
const actors: Actor[] = ['buyer', 'seller', 'courier', 'agent', 'system'];
it('allows these moves and no others', () => {
  const found: string[] = [];
  for (const status of orderStatuses) for (const event of events) for (const actor of actors) { const r = transition({ status, total: 100, deadlineAt: actor === 'system' ? now : later }, event, actor, now, t); if ('to' in r) found.push(`${actor}: ${status} > ${r.to}`); }
  expect(found.sort()).toEqual(['agent: CONFIRMED > CANCELLED', 'agent: IN_TRANSIT > LOST', 'agent: READY_TO_SHIP > CANCELLED', 'buyer: AWAITING_CONFIRMATION > CANCELLED', 'buyer: AWAITING_CONFIRMATION > CONFIRMED', 'buyer: AWAITING_PAYMENT > CANCELLED', 'buyer: CONFIRMED > CANCELLED', 'buyer: DELIVERED > COMPLETED', 'buyer: DRAFT > AWAITING_CONFIRMATION', 'buyer: READY_TO_SHIP > CANCELLED', 'courier: IN_TRANSIT > DELIVERED', 'courier: IN_TRANSIT > LOST', 'courier: IN_TRANSIT > REFUSED', 'courier: READY_TO_SHIP > IN_TRANSIT', 'courier: REFUSED > RETURNING', 'courier: RETURNING > RETURNED', 'seller: CONFIRMED > CANCELLED', 'seller: CONFIRMED > READY_TO_SHIP', 'seller: READY_TO_SHIP > CANCELLED', 'system: AWAITING_CONFIRMATION > EXPIRED', 'system: AWAITING_PAYMENT > EXPIRED', 'system: CONFIRMED > CANCELLED', 'system: DELIVERED > COMPLETED', 'system: READY_TO_SHIP > CANCELLED'].sort());
});
describe('conditions', () => {
  const at = (status: 'AWAITING_CONFIRMATION' | 'CONFIRMED' | 'IN_TRANSIT' | 'DELIVERED', deadlineAt: Date | null = later) => ({ status, total: 100, deadlineAt });
  it('needs the right code, amount and time', () => {
    expect(transition(at('AWAITING_CONFIRMATION'), { type: 'confirm', codeValid: false }, 'buyer', now, t)).toEqual({ problem: 'wrong_code' }); expect(transition(at('AWAITING_CONFIRMATION', now), { type: 'confirm', codeValid: true }, 'buyer', now, t)).toEqual({ problem: 'too_late' });
    for (const collected of [99, 101, 0]) expect(transition(at('IN_TRANSIT', null), { type: 'deliver', collected }, 'courier', now, t)).toEqual({ problem: 'wrong_amount' });
    expect(transition(at('DELIVERED'), { type: 'complete' }, 'system', now, t)).toEqual({ problem: 'too_early' }); expect(transition(at('DELIVERED', null), { type: 'complete' }, 'system', now, t)).toEqual({ problem: 'too_early' });
  });
  it('sets deadlines, and a label does not extend one', () => {
    const until = (r: ReturnType<typeof transition>) => ('to' in r && r.deadline ? (r.deadline.getTime() - now.getTime()) / 60_000 : null);
    expect(until(transition({ status: 'DRAFT', total: 1, deadlineAt: null }, { type: 'place' }, 'buyer', now, t))).toBe(30); expect(until(transition(at('AWAITING_CONFIRMATION'), { type: 'confirm', codeValid: true }, 'buyer', now, t))).toBe(3 * 1440); expect(until(transition(at('IN_TRANSIT', null), { type: 'deliver', collected: 100 }, 'courier', now, t))).toBe(48 * 60);
    expect(transition(at('CONFIRMED'), { type: 'label' }, 'seller', now, t)).toEqual({ to: 'READY_TO_SHIP', deadline: later });
  });
  it('puts items back only when that is safe', () => { expect(itemsAfter('CANCELLED', 'buyer')).toBe('active'); expect(itemsAfter('CANCELLED', 'system')).toBe('hidden'); expect(itemsAfter('RETURNED', 'courier')).toBe('hidden'); expect(freesItems('LOST')).toBe(false); expect(whenOver('IN_TRANSIT')).toBeNull(); });
});
it.each([[3000, [2000, 2000]], [1000, [333, 333, 334]], [7, [5, 1, 1]], [3, [100000, 1, 1]], [4999, [2500, 1700, 1300]]])('splits %s over %j exactly', (total, prices) => { const p = splitTotal(total, prices); expect(p.reduce((a, b) => a + b)).toBe(total); expect(p.every(x => Number.isInteger(x) && x > 0)).toBe(true); });
describe('books', () => {
  const sale = { courier: 'mock', sellerId: 'x', items: 2000, shipping: 300, fee: 150, commission: 40 }, sum = (l: { amount: number }[]) => l.reduce((a, e) => a + e.amount, 0);
  it('every posting is balanced', () => { for (const l of [delivered(sale), completed(sale), settled(sale), lost(sale), unpaidTrip(sale, 'platform'), unpaidTrip(sale, 'seller')]) { expect(sum(l)).toBe(0); expect(l.every(e => e.amount !== 0)).toBe(true); } });
  it('a settled sale leaves nothing with the courier or the seller', () => { const left = new Map<string, number>(); for (const e of [...delivered(sale), ...completed(sale), ...settled(sale)]) left.set(e.account, (left.get(e.account) ?? 0) + e.amount); expect([...left].filter(([, n]) => n)).toEqual([['platform:income', -190], ['platform:bank', 190]]); });
});
describe('settlement file', () => {
  const head = 'tracking_code;collected;paid_to_seller;paid_to_platform';
  it('reads good lines', () => expect(readSettlement(`\uFEFF${head}\r\nMOCK-1;2450;2000;150\r\n\r\n`)).toEqual({ lines: [{ trackingCode: 'MOCK-1', collected: 2450, paidToSeller: 2000, paidToPlatform: 150 }] }));
  it.each([['no header', 'MOCK-1;1;1;1', [1]], ['empty', '', [1]], ['only a header', head, [1]], ['decimals, words, repeats, columns', `${head}\nA-1;10,5;1;1\nA-2;1;1;1\nA-2;1;1;1\nA-3;1;1\nA-4;-1;1;1`, [2, 4, 5, 6]]])('refuses: %s', (_, text, badLines) => expect(readSettlement(text)).toEqual({ badLines }));
  it('names the first difference', () => { const l = { trackingCode: 'a', collected: 2450, paidToSeller: 2000, paidToPlatform: 150 }, e = { status: 'COMPLETED', total: 2450, seller: 2000, platform: 150, paid: false }; expect(compare(l, e)).toBeNull(); expect(compare(l, null)).toBe('unknown_parcel'); expect(compare(l, { ...e, paid: true })).toBe('already_paid'); expect(compare(l, { ...e, status: 'DELIVERED' })).toBe('not_completed'); expect(compare({ ...l, collected: 1 }, e)).toBe('collected'); expect(compare({ ...l, paidToSeller: 1 }, e)).toBe('seller'); expect(compare({ ...l, paidToPlatform: 1 }, e)).toBe('platform'); });
});
it('accepts a landmark instead of a street, and says what is wrong', () => {
  const form = (o: object) => { const f = new FormData(); for (const [k, v] of Object.entries({ fullName: 'Provë Prova', phone: '069 123 4567', municipality: 'Korçë', landmark: 'Pranë parkut', ...o })) f.set(k, v); return readAddress(f, ['Korçë']); };
  expect(form({})).toEqual({ address: { fullName: 'Provë Prova', phone: '+355691234567', municipality: 'Korçë', locality: 'Korçë', street: '', landmark: 'Pranë parkut' } });
  expect(form({ fullName: 'a', phone: '1', municipality: 'Romë', landmark: '' })).toMatchObject({ errors: { fullName: 'name', phone: 'phone', municipality: 'city', street: 'findable' } });
});
