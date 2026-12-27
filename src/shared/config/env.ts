import { z } from 'zod';

const schema = z.object({
  APP_ENV: z.enum(['local', 'test', 'staging', 'production']),
  APP_URL: z.url(),
  DATABASE_URL: z.string().startsWith('postgres'),
  AUTH_PROVIDER: z.enum(['supabase', 'mock']),
  SMS_PROVIDER: z.enum(['none', 'mock']).default('none'),
  STORAGE_PROVIDER: z.enum(['none', 'mock']).default('none'),
  COURIER_PROVIDER: z.enum(['none', 'mock']).default('none'),
  /** Opens /api/worker for the scheduler. Without it the endpoint stays closed. */
  WORKER_SECRET: z.string().min(32).optional(),
  OTP_SECRET: z.string().min(32),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional()
}).superRefine((e, ctx) => {
  const real = e.APP_ENV === 'staging' || e.APP_ENV === 'production' || !!process.env.VERCEL;
  if (real && (e.AUTH_PROVIDER === 'mock' || e.SMS_PROVIDER === 'mock' || e.STORAGE_PROVIDER === 'mock' || e.COURIER_PROVIDER === 'mock')) ctx.addIssue({ code: 'custom', message: 'Mock providers are allowed only locally and in tests.' });
  if (e.AUTH_PROVIDER === 'supabase' && !(e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)) ctx.addIssue({ code: 'custom', message: 'Supabase URL and publishable key are required.' });
});
export type Env = z.infer<typeof schema>;
export const parseEnv = (source: Record<string, string | undefined>): Env => schema.parse(source);

let cached: Env | undefined;
export const env = () => (cached ??= parseEnv(process.env));
