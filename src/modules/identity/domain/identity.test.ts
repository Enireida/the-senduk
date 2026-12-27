import { describe, expect, it } from 'vitest';
import { maskPhone, normalisePhone } from './phone';
import { parseUsername } from './username';
describe('phone', () => {
  it.each(['069 123 4567', '+355 69 123 4567', '00355691234567', '355691234567', '+355 (0)69-123-4567'])('accepts %s', p => expect(normalisePhone(p)).toBe('+355691234567'));
  it.each(['', '042 123 456', '065 123 4567', '069 123 456', '+39 333 123 4567', '069123456a'])('rejects "%s"', p => expect(normalisePhone(p)).toBeNull());
  it('masks the middle', () => expect(maskPhone('+355691234567')).toBe('+35569 ••• 567'));
});
describe('username', () => {
  it('lowercases', () => expect(parseUsername(' Elira.H ')).toBe('elira.h'));
  it.each(['ab', '.abc', 'admin', 'ë-lira', 'a'.repeat(25)])('rejects %s', n => expect(parseUsername(n)).toBeNull());
});
