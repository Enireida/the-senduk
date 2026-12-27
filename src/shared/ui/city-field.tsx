'use client';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { counties } from '@/config/cities';
import { SelectField } from './fields';
/** Every place we know, under its county. */
export function CityField(props: Omit<ComponentProps<typeof SelectField>, 'groups'>) {
  const t = useTranslations('Places');
  return <SelectField {...props} groups={Object.entries(counties).map(([name, places]) => ({ label: t('county', { name }), options: places.map(p => ({ value: p, label: p })) }))} />;
}
