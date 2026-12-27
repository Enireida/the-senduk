'use server';
import { getLocale, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { brand } from '@/config/brand';
import { cities } from '@/config/cities';
import { redirect } from '@/i18n/navigation';
import { isUuid, parsePrice } from '@/modules/catalog/domain/listing';
import { currentUser, type Member } from '@/modules/identity';
import { isStaff } from '@/modules/identity/access';
import { sendCode } from '@/modules/identity/application/codes';
import { smsSender } from '@/modules/identity/infrastructure/sms';
import { courier } from '@/modules/shipping';
import { env } from '@/shared/config/env';
import { systemDb } from '@/shared/db/server';
import { formatMoney, lek } from '@/shared/money';
import { allow } from '@/shared/rate-limit';
import { clientIp } from '@/shared/rate-limit/client-ip';
import { confirmOrder, placeOrder, type PlaceProblem, saveAddress, type Source } from '../application/checkout';
import { prepareShipment, type Scan, scanByStaff } from '../application/delivery';
import { moveOrder, type MoveResult } from '../application/move';
import { getOrder, runningOrder } from '../application/read-orders';
import { handleRow, importSettlement } from '../application/settlements';
import { type AddressErrors, readAddress } from '../domain/address';
import { cancelReasons, type OrderProblem, refuseReasons } from '../domain/order-machine';

export type OrderError = PlaceProblem | OrderProblem | 'code_expired' | 'signed_out' | 'suspended' | 'too_many' | 'sms_unavailable' | 'courier_unavailable' | 'failed';
export type OrderState = { problem?: OrderError; errors?: AddressErrors; values?: Record<string, string>; sent?: boolean };
const text = (f: FormData, k: string) => { const v = f.get(k); return typeof v === 'string' ? v : ''; };
async function person(limit: string, count: number): Promise<Member | OrderError> {
  const { member } = await currentUser();
  if (!member) return 'signed_out';
  if (member.suspended) return 'suspended';
  return (await allow(systemDb(), `${limit}:${member.id}`, count, 3600)) ? member : 'too_many';
}
const after = (r: MoveResult | { problem: 'code_expired' }): OrderState => { revalidatePath('/', 'layout'); return typeof r === 'string' ? {} : { problem: r.problem }; };

async function textCode(userId: string, orderId: string): Promise<'sent' | OrderError> {
  const sms = smsSender(), o = await getOrder(systemDb(), userId, orderId);
  if (!sms) return 'sms_unavailable';
  if (!o?.address || o.status !== 'AWAITING_CONFIRMATION') return 'closed';
  const t = await getTranslations('Sms'), locale = await getLocale();
  const r = await sendCode({ db: systemDb(), sms, secret: env().OTP_SECRET }, { kind: 'order', userId, target: orderId, phone: o.address.phone, ip: await clientIp(), message: code => t('order', { code, brand: brand.name, number: o.number, total: formatMoney(lek(o.total), locale) }) });
  return r === 'sent' ? 'sent' : 'too_many';
}
export async function placeAction(source: Source, expected: number, _: OrderState, form: FormData): Promise<OrderState> {
  const m = await person('order', 20), read = readAddress(form, cities);
  if (typeof m === 'string') return { problem: m };
  if ('errors' in read) return { errors: read.errors, values: read.values };
  const values = read.address, by = courier();
  if (!by) return { problem: 'courier_unavailable', values };
  if (!smsSender()) return { problem: 'sms_unavailable', values };
  const ids = 'ids' in source ? source.ids : [source.offerId];
  if (!Array.isArray(ids) || !ids.length || !ids.every(i => typeof i === 'string' && isUuid(i)) || !Number.isSafeInteger(expected)) return { problem: 'not_found', values };
  const r = await placeOrder(systemDb(), by, m.id, source, read.address, expected);
  if ('problem' in r) {
    const mine = r.problem === 'unavailable' && 'ids' in source ? await runningOrder(systemDb(), m.id, source.ids) : null; // clicked twice
    if (mine) return redirect({ href: { pathname: '/orders/[id]', params: { id: mine } }, locale: await getLocale() });
    if (r.problem === 'price_changed') revalidatePath('/', 'layout');
    return { problem: r.problem, values };
  }
  await saveAddress(systemDb(), m.id, read.address);
  await textCode(m.id, r.orderId); // when it fails, the order page offers to send it again
  revalidatePath('/', 'layout');
  return redirect({ href: { pathname: '/orders/[id]', params: { id: r.orderId } }, locale: await getLocale() });
}
export async function codeAction(orderId: string, _: OrderState, form: FormData): Promise<OrderState> {
  const m = await person('order-step', 120);
  if (typeof m === 'string') return { problem: m };
  if (!isUuid(orderId)) return { problem: 'not_found' };
  if (form.get('step') === 'send') { const r = await textCode(m.id, orderId); return r === 'sent' ? { sent: true } : { problem: r }; }
  const code = text(form, 'code').replace(/\s/g, '');
  return /^\d{6}$/.test(code) ? after(await confirmOrder({ db: systemDb(), secret: env().OTP_SECRET }, m.id, orderId, code)) : { problem: 'wrong_code' };
}
export async function cancelAction(orderId: string, _: OrderState, form: FormData): Promise<OrderState> {
  const m = await person('order-step', 120), side = form.get('side') === 'seller' ? 'seller' : 'buyer', reason = cancelReasons[side].find(r => r === form.get('reason'));
  if (typeof m === 'string') return { problem: m };
  if (!isUuid(orderId) || !reason) return { problem: 'not_found' };
  return after(await moveOrder(systemDb(), orderId, { type: 'cancel', reason }, { actor: side, id: m.id })); // moveOrder checks that this person is that side
}
export async function receivedAction(orderId: string): Promise<OrderState> {
  const m = await person('order-step', 120);
  if (typeof m === 'string') return { problem: m };
  return isUuid(orderId) ? after(await moveOrder(systemDb(), orderId, { type: 'complete' }, { actor: 'buyer', id: m.id })) : { problem: 'not_found' };
}
export async function prepareAction(orderId: string, _: OrderState, form: FormData): Promise<OrderState> {
  const m = await person('order-step', 120), read = readAddress(form, cities), by = courier();
  if (typeof m === 'string') return { problem: m };
  if ('errors' in read) return { errors: read.errors, values: read.values };
  if (!by) return { problem: 'courier_unavailable', values: read.address };
  if (!isUuid(orderId)) return { problem: 'not_found' };
  const r = await prepareShipment(systemDb(), by, m.id, orderId, read.address);
  if (typeof r === 'string') await saveAddress(systemDb(), m.id, read.address);
  return after(r);
}

export async function scanAction(trackingCode: string, _: OrderState, form: FormData): Promise<OrderState> {
  const { member } = await currentUser(), type = text(form, 'type'), reason = refuseReasons.find(r => r === form.get('reason'));
  if (!member || !isStaff(member) || courier()?.id !== 'mock') return { problem: 'not_allowed' };
  const scan: Scan | null = type === 'deliver' ? { type, collected: parsePrice(text(form, 'collected')) ?? 0 } : type === 'refuse' && reason ? { type, reason } : type === 'pickup' || type === 'lose' || type === 'return_start' || type === 'return_done' ? { type } : null;
  return scan ? after(await scanByStaff(systemDb(), member.id, trackingCode, scan)) : { problem: 'not_found' };
}
export type ImportState = { matched?: number; different?: number; problem?: 'already_imported' | 'badDate' | 'badLines'; lines?: string };
export async function importAction(_: ImportState, form: FormData): Promise<ImportState> {
  const { member } = await currentUser(), by = courier(), date = text(form, 'period');
  if (!member || !isStaff(member) || !by) return {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { problem: 'badDate' };
  const r = await importSettlement(systemDb(), member.id, by.id, text(form, 'file').slice(0, 400_000), date);
  if ('badLines' in r) return { problem: 'badLines', lines: r.badLines.slice(0, 20).join(', ') };
  revalidatePath('/', 'layout');
  return r;
}
export async function rowAction(rowId: string, form: FormData): Promise<void> {
  const { member } = await currentUser(), note = text(form, 'note').trim().slice(0, 300);
  if (!member || !isStaff(member) || !isUuid(rowId)) return;
  if (form.get('kind') === 'check') await handleRow(systemDb(), member.id, rowId, { kind: 'check' });
  else if (note) await handleRow(systemDb(), member.id, rowId, { kind: 'close', note });
  revalidatePath('/', 'layout');
}
