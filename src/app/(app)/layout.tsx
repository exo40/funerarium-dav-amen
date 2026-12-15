import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/session';
import { Sidebar } from '@/components/Sidebar';
import { Topbar } from '@/components/Topbar';
import { BellLink, NotifBell } from '@/components/NotifBell';
import { InactivityGuard } from '@/components/InactivityGuard';
import { FlashClear } from '@/components/FlashClear';
import { ROLE_HOME } from '@/lib/roles';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.status !== 'actif') redirect('/compte-en-attente');
  const bellHref = `${ROLE_HOME[user.role]}/notifications`;

  return (
    <div className="min-h-screen">
      <Sidebar role={user.role} />
      <div className="lg:pl-24">
        <Topbar
          prenom={user.prenom} nom={user.nom} role={user.role} promotion={user.promotion}
          bell={<Suspense fallback={<BellLink href={bellHref} unread={0} />}><NotifBell userId={user.id} href={bellHref} /></Suspense>}
        />
        <main className="page-in mx-auto max-w-7xl p-4 sm:p-8">{children}</main>
      </div>
      <InactivityGuard />
      <FlashClear />
    </div>
  );
}
