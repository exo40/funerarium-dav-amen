import Link from 'next/link';
import { Bell } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';

export function BellLink({ href, unread }: { href: string; unread: number }) {
  return (
    <Link href={href} className="relative p-1" aria-label={`Notifications (${unread} non lues)`}>
      <Bell className="h-5 w-5 text-brand-900" />
      {unread > 0 && <span className="absolute right-0.5 top-0 h-2.5 w-2.5 rounded-full bg-gold" />}
    </Link>
  );
}

// Chargée en différé (Suspense) : la page ne l'attend plus pour s'afficher
export async function NotifBell({ userId, href }: { userId: string; href: string }) {
  const supabase = await createClient();
  const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('lu', false);
  return <BellLink href={href} unread={count ?? 0} />;
}
