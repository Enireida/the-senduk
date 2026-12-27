import { useTranslations } from 'next-intl';
import { env } from '@/shared/config/env';
import { Button } from '@/shared/ui/button';
import { googleAction } from './actions';
export function GoogleButton() { const t = useTranslations('Auth'); return env().AUTH_PROVIDER === 'supabase' && env().GOOGLE_SIGN_IN === 'on' ? <form action={googleAction}><Button type="submit" look="secondary" wide>{t('google')}</Button></form> : null; }
