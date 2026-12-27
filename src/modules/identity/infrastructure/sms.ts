import 'server-only';
import { appendFile, mkdir } from 'node:fs/promises';
import { env } from '@/shared/config/env';
import type { SmsSender } from '../application/ports';

/** MOCK. Writes to .local/sms.log instead of sending. */
const mockSms: SmsSender = { async send(phone, text) { await mkdir('.local', { recursive: true }); await appendFile('.local/sms.log', JSON.stringify({ phone, text }) + '\n'); } };
/** Null until an SMS provider is chosen (docs/OPEN_QUESTIONS.md, question 8). */
export const smsSender = (): SmsSender | null => (env().SMS_PROVIDER === 'mock' ? mockSms : null);
