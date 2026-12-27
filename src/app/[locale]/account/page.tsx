import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { brand } from '@/config/brand';
import { Link, redirect } from '@/i18n/navigation';
import { currentUser } from '@/modules/identity';
import { isStaff } from '@/modules/identity/access';
import { maskPhone } from '@/modules/identity/domain/phone';
import { signOutAction } from '@/modules/identity/ui/actions';
import { PhoneForm, ProfileForm } from '@/modules/identity/ui/forms';
import { MockSmsNote } from '@/modules/identity/ui/mock-sms-note';
import { Button } from '@/shared/ui/button';
import { buttonClass } from '@/shared/ui/button-class';
import { Card, Leader } from '@/shared/ui/sheet';
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Account'))('title') });
export default async function Page() {
  const t = await getTranslations('Account'), { identity, member } = await currentUser(), locale = await getLocale();
  if (!identity) return redirect({ href: '/sign-in', locale });
  if (!member) return redirect({ href: '/welcome', locale });
  return <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12"><div className="grid content-start gap-7">
    <section aria-label={t('card')} className="member-card relative grid gap-2.5 rounded-card px-6 pt-5 pb-6 shadow-sheet"><div className="flex flex-wrap items-baseline justify-between gap-x-3 border-b-4 border-double border-cherry pb-2 text-cherry"><span className="font-display text-2xl leading-tight">{brand.name}</span><span className="font-type">{t('card')}</span></div>
      <h1 className="font-script text-[clamp(3.25rem,7vw,5.25rem)] leading-[1.15] break-all">{member.username}</h1><dl className="grid gap-2 font-type leading-snug"><Leader name={t('city')}>{member.city}</Leader><Leader name={t('email')}><span className="break-all">{member.email}</span></Leader></dl>
      {member.phoneVerified && <p className="mt-2 -rotate-3 justify-self-end rounded-control border-4 border-double border-cherry px-3 pt-2 pb-1 font-type text-cherry">{t('phoneVerified', { phone: maskPhone(member.phone!) })}</p>}</section>
    <nav aria-label={t('title')} className="flex flex-wrap items-center gap-2"><Link href="/orders" className={buttonClass()}>{t('orders')}</Link><Link href={{ pathname: '/member/[username]', params: { username: member.username } }} className={buttonClass('accent')}>{t('viewProfile')}</Link>{isStaff(member) && <><Link href="/moderation" className={buttonClass('secondary')}>{t('moderation')}</Link><Link href="/operations" className={buttonClass('secondary')}>{t('operations')}</Link></>}</nav>
    <form action={signOutAction}><Button type="submit" look="quiet">{t('signOut')}</Button></form></div>
    <div className="grid content-start gap-7">{!member.phoneVerified && <Card><section className="grid gap-5"><h2 className="text-2xl">{t('phoneTitle')}</h2><MockSmsNote /><PhoneForm /></section></Card>}
    <Card><section className="grid gap-5"><h2 className="text-2xl">{t('profileTitle')}</h2><ProfileForm city={member.city} bio={member.bio} /></section></Card></div></div>;
}
