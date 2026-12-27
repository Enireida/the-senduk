import type { Courier } from '../application/ports';
/** MOCK. No parcel moves and the prices are placeholders, not an offer from any courier. Scans are entered on the operations page. */
export const mockCourier: Courier = {
  id: 'mock',
  quote: async ({ parcel }) => ({ price: { small: 300, medium: 300, large: 500 }[parcel], minDays: 1, maxDays: 3 }),
  createShipment: async ({ reference }) => ({ trackingCode: `MOCK-${reference.replaceAll('-', '').slice(0, 10).toUpperCase()}` })
};
