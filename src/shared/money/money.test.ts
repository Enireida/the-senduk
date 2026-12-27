import { describe, expect, it } from 'vitest';
import { buyerFee, formatMoney, lek } from '.';

const rules = { fixed: 50, bps: 500 };
describe('money', () => {
  it('rejects fractions', () => expect(() => lek(10.5)).toThrow());
  it('groups thousands', () => { expect(formatMoney(lek(1250000), 'sq')).toBe('1\u00a0250\u00a0000\u00a0lekë'); expect(formatMoney(lek(300), 'en')).toBe('300\u00a0ALL'); });
  it.each([[2000, 150], [300, 65], [309, 65], [310, 66], [1, 50]])('fee for %i is %i', (total, fee) => expect(buyerFee(total, rules)).toBe(fee));
  it('rejects a zero total', () => expect(() => buyerFee(0, rules)).toThrow());
});
