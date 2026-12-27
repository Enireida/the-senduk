import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { buttonClass } from '@/shared/ui/button-class';
import { EmptyState } from '@/shared/ui/feedback';
export default function NotFound() { const t = useTranslations('Errors'); return <EmptyState title={t('notFoundTitle')} text={t('notFoundText')} action={<Link href="/" className={buttonClass('secondary')}>{t('home')}</Link>} />; }
