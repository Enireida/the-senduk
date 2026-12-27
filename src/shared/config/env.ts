import { z } from 'zod';

const schema = z.object({
  APP_ENV: z.enum(['local', 'test', 'staging', 'production']),
  APP_URL: z.url(),
  DATABASE_URL: z.string().startsWith('postgres'),
  AUTH_PROVIDER: z.enum(['supabase', 'mock']),
  SMS_PROVIDER: z.enum(['none', 'mock']).default('none'),
  STORAGE_PROVIDER: z.enum(['none', 'mock', 'supabase']).default('none'),
  COURIER_PROVIDER: z.enum(['none', 'mock']).default('none'),
  /** Opens /api/worker for the scheduler. Without it the endpoint stays closed. */
  WORKER_SECRET: z.string().min(32).optional(),
  OTP_SECRET: z.string().min(32),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  /** Opens the photo bucket. Never sent to a browser. */
  SUPABASE_SECRET_KEY: z.string().optional(),
  /** Shows the Google button. Switch Google on in Supabase first. */
  GOOGLE_SIGN_IN: z.enum(['on', 'off']).default('off'),
  /** The header in which the host itself writes the visitor's address. A header the visitor can write would defeat the limits. */
  CLIENT_IP_HEADER: z.string().default('x-forwarded-for')
}).superRefine((e, ctx) => {
  const real = e.APP_ENV === 'staging' || e.APP_ENV === 'production' || !!process.env.VERCEL || !!process.env.NETLIFY || !!process.env.AWS_LAMBDA_FUNCTION_NAME;
  if (real && (e.AUTH_PROVIDER === 'mock' || e.SMS_PROVIDER === 'mock' || e.STORAGE_PROVIDER === 'mock' || e.COURIER_PROVIDER === 'mock')) ctx.addIssue({ code: 'custom', message: 'Mock providers are allowed only locally and in tests.' });
  if (real && !e.APP_URL.startsWith('https://')) ctx.addIssue({ code: 'custom', message: 'APP_URL must start with https://.' });
  if (e.STORAGE_PROVIDER === 'supabase' && !(e.NEXT_PUBLIC_SUPABASE_URL && e.SUPABASE_SECRET_KEY)) ctx.addIssue({ code: 'custom', message: 'Photo storage needs the Supabase URL and the secret key.' });
  if (e.SUPABASE_SECRET_KEY && e.SUPABASE_SECRET_KEY === e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ctx.addIssue({ code: 'custom', message: 'The secret key must not be the publishable key.' });
  if (e.AUTH_PROVIDER === 'supabase' && !(e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)) ctx.addIssue({ code: 'custom', message: 'Supabase URL and publishable key are required.' });
});
export type Env = z.infer<typeof schema>;
export const parseEnv = (source: Record<string, string | undefined>): Env => schema.parse(source);

let cached: Env | undefined;
export const env = () => (cached ??= parseEnv(process.env));
