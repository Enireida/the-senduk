import { normalisePhone } from '@/modules/identity/domain/phone';
export type Address = { fullName: string; phone: string; municipality: string; locality: string; street: string; landmark: string };
export type AddressErrors = Partial<Record<keyof Address, 'name' | 'phone' | 'city' | 'findable'>>;
export const addressFields = ['fullName', 'phone', 'municipality', 'locality', 'street', 'landmark'] as const;
/** Many places have no street number, so a landmark is as good as a street. */
export function readAddress(form: FormData, cities: readonly string[]): { address: Address } | { errors: AddressErrors; values: Record<string, string> } {
  const get = (k: string) => { const v = form.get(k); return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 160) : ''; };
  const values = Object.fromEntries(addressFields.map(k => [k, get(k)])) as Address, phone = normalisePhone(values.phone), errors: AddressErrors = {};
  if (values.fullName.length < 3) errors.fullName = 'name';
  if (!phone) errors.phone = 'phone';
  if (!cities.includes(values.municipality)) errors.municipality = 'city';
  if (!values.street && !values.landmark) errors.street = 'findable';
  return Object.keys(errors).length ? { errors, values } : { address: { ...values, phone: phone!, locality: values.locality || values.municipality } };
}
