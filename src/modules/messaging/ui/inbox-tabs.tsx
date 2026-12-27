import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
export function InboxTabs({ on, news }: { on: 'messages' | 'notifications'; news: { conversations: number; notifications: number } }) {
  const t = useTranslations('Inbox'), tabs = [['messages', '/inbox', news.conversations], ['notifications', '/notifications', news.notifications]] as const;
  return <nav aria-label={t('title')} className="flex gap-6 border-b-2 border-line">{tabs.map(([key, href, n]) => <Link key={key} href={href} aria-current={on === key ? 'page' : undefined} className={`-mb-px inline-flex min-h-12 items-center gap-2 border-b-3 font-semibold ${on === key ? 'border-cherry' : 'border-transparent text-muted'}`}>{t(key)}{n > 0 && <span className="rounded-full bg-cherry px-2 text-sm text-on-cherry"><span aria-hidden="true">{n > 99 ? '99+' : n}</span><span className="sr-only">{t('unread', { n })}</span></span>}</Link>)}</nav>;
}
