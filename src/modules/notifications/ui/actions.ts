'use server';
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/modules/identity';
import { systemDb } from '@/shared/db/server';
import { readNotifications } from '../application/notifications';
export async function readAllAction(): Promise<void> {
  const { member } = await currentUser();
  if (!member) return;
  await readNotifications(systemDb(), member.id);
  revalidatePath('/', 'layout');
}
