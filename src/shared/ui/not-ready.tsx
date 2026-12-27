import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { buttonClass } from './button-class';
import { EmptyState } from './feedback';
/** Honest placeholder for routes built in later phases. */
export function NotReady({ page }: { page: 'search' | 'sell' | 'inbox' }) {
  const t = useTranslations('NotReady');
  return <EmptyState title={t(`${page}.title`)} text={t(`${page}.text`)} action={<Link href="/" className={buttonClass('secondary')}>{t('home')}</Link>} />;
}
