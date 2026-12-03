'use client';
import { useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
export function ConversationRefresh({enabled}: {enabled: boolean}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    if (!enabled || pending) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !document.querySelector('.conversation-thread form[aria-busy="true"]')) {
        startTransition(() => router.refresh());
      }
    }, 8000);
    return () => window.clearInterval(id);
  }, [enabled, pending, router]);
  return <button type="button" className="btn btn-outline" disabled={pending} onClick={() => startTransition(() => router.refresh())}>{pending?'Actualisation…':'Actualiser les messages'}</button>;
}
