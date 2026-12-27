import { defineRouting } from 'next-intl/routing';
export const routing = defineRouting({
  locales: ['sq', 'en'], defaultLocale: 'sq', localePrefix: 'as-needed', localeDetection: false,
  pathnames: {
    '/': '/', '/design': '/design',
    '/sign-in': { sq: '/hyr' }, '/sign-up': { sq: '/regjistrohu' }, '/forgot-password': { sq: '/harrova-fjalekalimin' }, '/new-password': { sq: '/fjalekalimi-i-ri' }, '/how-it-works': { sq: '/si-funksionon' }, '/terms': { sq: '/kushtet' }, '/privacy': { sq: '/privatesia' }, '/welcome': { sq: '/mire-se-erdhe' }, '/account': { sq: '/llogaria' },
    '/search': { sq: '/kerko' }, '/sell': { sq: '/shit' }, '/sell/[id]': { sq: '/shit/[id]' }, '/item/[id]': { sq: '/artikulli/[id]' }, '/member/[username]': { sq: '/profili/[username]' }, '/moderation': { sq: '/moderimi' }, '/inbox': { sq: '/mesazhe' }, '/inbox/[id]': { sq: '/mesazhe/[id]' }, '/checkout': { sq: '/porosit' }, '/orders': { sq: '/porosite' }, '/orders/[id]': { sq: '/porosite/[id]' }, '/operations': { sq: '/operacionet' }, '/notifications': { sq: '/njoftimet' }, '/bundle/[username]': { sq: '/paketa/[username]' }
  }
});
export type Locale = (typeof routing.locales)[number];
