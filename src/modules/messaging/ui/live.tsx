'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { readAction } from './actions';
/** Asks the server again while the page is visible. Realtime needs Supabase, which is not connected yet. */
export function LiveRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const look = () => { if (document.visibilityState === 'visible') router.refresh(); }, timer = setInterval(look, seconds * 1000);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look); };
  }, [router, seconds]);
  return null;
}
/** Keeps the newest message in view and tells the server it was seen. */
export function ConversationEnd({ conversationId, lastId, unread }: { conversationId: string; lastId: string; unread: boolean }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lastId]);
  useEffect(() => { if (unread) void readAction(conversationId); }, [conversationId, lastId, unread]);
  return <div ref={end} className="scroll-mb-48 lg:scroll-mb-36" />;
}
