import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link, redirect } from '@/i18n/navigation';
import { currentUser } from '@/modules/identity';
import { isStaff } from '@/modules/identity/access';
import { maskPhone } from '@/modules/identity/domain/phone';
import { signOutAction } from '@/modules/identity/ui/actions';
import { PhoneForm, ProfileForm } from '@/modules/identity/ui/forms';
import { MockSmsNote } from '@/modules/identity/ui/mock-sms-note';
import { Button } from '@/shared/ui/button';
import { buttonClass } from '@/shared/ui/button-class';
export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('Account'))('title') });
export default async function Page() {
  const t = await getTranslations('Account'), { identity, member } = await currentUser(), locale = await getLocale();
  if (!identity) return redirect({ href: '/sign-in', locale });
  if (!member) return redirect({ href: '/welcome', locale });
  return <div className="grid gap-10 pt-4 lg:grid-cols-[1fr_2fr] lg:gap-16"><div className="grid content-start justify-items-start gap-3"><h1 className="text-4xl break-all">{member.username}</h1><p className="break-all text-muted">{member.email}</p><Link href={{ pathname: '/member/[username]', params: { username: member.username } }} className={buttonClass('secondary')}>{t('viewProfile')}</Link><Link href="/orders" className={buttonClass('secondary')}>{t('orders')}</Link>{isStaff(member) && <><Link href="/moderation" className={buttonClass('secondary')}>{t('moderation')}</Link><Link href="/operations" className={buttonClass('secondary')}>{t('operations')}</Link></>}<form action={signOutAction}><Button type="submit" look="quiet">{t('signOut')}</Button></form></div>
    <div className="grid max-w-xl gap-12"><section className="grid gap-5"><h2 className="text-2xl">{t('phoneTitle')}</h2>{member.phoneVerified ? <p className="font-semibold text-green">{t('phoneVerified', { phone: maskPhone(member.phone!) })}</p> : <><MockSmsNote /><PhoneForm /></>}</section>
    <section className="grid gap-5"><h2 className="text-2xl">{t('profileTitle')}</h2><ProfileForm city={member.city} bio={member.bio} /></section></div></div>;
}
