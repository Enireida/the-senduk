import type { Address } from '@/modules/orders/domain/address';
export type Parcel = 'small' | 'medium' | 'large';
export type Quote = { price: number; minDays: number; maxDays: number };
/** What we need from a courier. Written before one is chosen: check it against the real contract and documentation. */
export interface Courier {
  id: string;
  /** Null when the courier does not serve the route. */
  quote(route: { from: string; to: string; parcel: Parcel }): Promise<Quote | null>;
  /** Must give the same parcel when called twice with the same reference. */
  createShipment(input: { reference: string; pickup: Address; delivery: Address; parcel: Parcel; collect: number }): Promise<{ trackingCode: string }>;
}
