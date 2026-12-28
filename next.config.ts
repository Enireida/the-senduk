import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
const dev = process.env.NODE_ENV === 'development';
// Inline scripts are needed by Next.js without nonces. Nonce-based CSP is a phase 8 task (docs/OPEN_QUESTIONS.md).
const csp = ["default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' blob: data:", "font-src 'self'", `connect-src 'self'${dev ? ' ws:' : ''}`, "object-src 'none'", "base-uri 'self'", "form-action 'self' https://*.supabase.co https://accounts.google.com", "frame-ancestors 'none'"].join('; ');
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false, // no floating N in the corner; errors still show
  serverExternalPackages: ['postgres'],
  headers: async () => [{ source: '/:path*', headers: [
    { key: 'Content-Security-Policy', value: csp }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=()' }, { key: 'Strict-Transport-Security', value: 'max-age=31536000' }
  ] }]
};
export default createNextIntlPlugin()(config);
