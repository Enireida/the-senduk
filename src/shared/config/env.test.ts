import { expect, it } from 'vitest';
import { parseEnv } from './env';
const base = { APP_ENV: 'local', APP_URL: 'http://localhost:3000', DATABASE_URL: 'postgres://x', AUTH_PROVIDER: 'mock', SMS_PROVIDER: 'mock', OTP_SECRET: 'x'.repeat(32) };
it('allows mocks locally', () => expect(parseEnv(base).AUTH_PROVIDER).toBe('mock'));
it.each(['staging', 'production'])('refuses mocks in %s', APP_ENV => expect(() => parseEnv({ ...base, APP_ENV })).toThrow(/Mock/));
it('needs Supabase keys for Supabase', () => expect(() => parseEnv({ ...base, AUTH_PROVIDER: 'supabase' })).toThrow(/Supabase/));
