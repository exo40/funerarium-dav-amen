'use client';
import { useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

const IDLE_MS = Number(process.env.NEXT_PUBLIC_IDLE_MINUTES ?? 20) * 60_000;

export function InactivityGuard() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const logout = async () => {
      const supabase = createClient();
      await supabase.rpc('log_session_event', { p_action: 'expiration_session' });
      await supabase.auth.signOut();
      window.location.href = '/connexion?expire=1';
    };
    let lastReset = 0;
    const reset = () => {
      const now = Date.now();
      if (timer.current && now - lastReset < 1000) return;
      lastReset = now;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(logout, IDLE_MS);
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      events.forEach((e) => window.removeEventListener(e, reset));
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return null;
}
