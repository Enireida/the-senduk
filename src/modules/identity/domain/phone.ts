/** Albanian mobile numbers in every common spelling, to +3556XXXXXXXX. Null when it is not one. */
export function normalisePhone(input: string): string | null {
  const digits = input.replace(/[\s().-]/g, '').replace(/^(\+355|00355|355)0?/, '').replace(/^0/, '');
  return /^6[6-9]\d{7}$/.test(digits) ? `+355${digits}` : null;
}
export const maskPhone = (phone: string) => `${phone.slice(0, 6)} ••• ${phone.slice(-3)}`;
