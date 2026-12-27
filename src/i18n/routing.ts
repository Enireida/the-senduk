import { defineRouting } from 'next-intl/routing';
export const routing = defineRouting({
  locales: ['sq', 'en'], defaultLocale: 'sq', localePrefix: 'as-needed', localeDetection: false,
  pathnames: {
    '/': '/', '/design': '/design',
    '/sign-in': { sq: '/hyr' }, '/sign-up': { sq: '/regjistrohu' }, '/welcome': { sq: '/mire-se-erdhe' }, '/account': { sq: '/llogaria' },
    '/search': { sq: '/kerko' }, '/sell': { sq: '/shit' }, '/inbox': { sq: '/mesazhe' }
  }
});
export type Locale = (typeof routing.locales)[number];
