import 'server-only';
import { env } from '@/shared/config/env';
import type { Courier } from './application/ports';
import { mockCourier } from './infrastructure/courier';
/** Null until a courier is chosen (docs/OPEN_QUESTIONS.md, question 4). Without one nothing can be bought. */
export const courier = (): Courier | null => (env().COURIER_PROVIDER === 'mock' ? mockCourier : null);
