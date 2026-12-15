'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Logo } from './Logo';
import { Icon } from './Icon';
import { NAV, type Role } from '@/lib/roles';
import { signOut } from '@/app/(auth)/actions';

export function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV[role];
  const home = items[0].href;
  const isActive = (href: string) => (href === home ? pathname === href : pathname.startsWith(href));
  const on = 'bg-[var(--c-accent-soft)] font-semibold text-[var(--c-accent-text)]';
  const off = 'text-ink-soft hover:bg-[var(--c-soft)] hover:text-[var(--c-text)]';

  // Bureau : colonne étroite, icône avec son nom dessous
  const rail = (
    <div className="flex h-full flex-col items-center py-4">
      <Link href={home} aria-label="Accueil" className="rounded-full"><Logo size={44} /></Link>
      <nav className="mt-6 flex w-full flex-1 flex-col gap-1 overflow-y-auto px-2" aria-label="Navigation principale">
        {items.map((it) => (
          <Link key={it.href} href={it.href} aria-current={isActive(it.href) ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-center text-[11px] leading-tight transition ${isActive(it.href) ? on : off}`}>
            <Icon name={it.icon} className="h-5 w-5" />
            {it.label}
          </Link>
        ))}
      </nav>
      <form action={signOut} className="w-full px-2 pt-2">
        <button className={`flex w-full flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[11px] ${off}`}>
          <LogOut className="h-5 w-5" aria-hidden /> Déconnexion
        </button>
      </form>
    </div>
  );

  // Téléphone et tablette : tiroir avec une liste classique
  const drawer = (
    <div className="flex h-full flex-col bg-[var(--c-surface)] p-4">
      <div className="mb-4 flex items-center gap-3">
        <Logo size={40} />
        <p className="font-serif text-lg font-bold leading-tight">FUNÉRARIUM<br />DAV-AMEN</p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Navigation principale">
        {items.map((it) => (
          <Link key={it.href} href={it.href} onClick={() => setOpen(false)} aria-current={isActive(it.href) ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] ${isActive(it.href) ? on : off}`}>
            <Icon name={it.icon} /> {it.label}
          </Link>
        ))}
      </nav>
      <form action={signOut}>
        <button className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] ${off}`}><LogOut className="h-[18px] w-[18px]" aria-hidden /> Se déconnecter</button>
      </form>
    </div>
  );

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Ouvrir le menu"
        className="fixed left-3 top-2.5 z-30 grid h-10 w-10 place-items-center rounded-xl border border-line bg-[var(--c-surface)] shadow-sm lg:hidden">
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative h-full w-72 max-w-[85%] border-r border-line">
            <button onClick={() => setOpen(false)} className="absolute right-2 top-2 z-10 p-2" aria-label="Fermer le menu"><X className="h-5 w-5" /></button>
            {drawer}
          </div>
        </div>
      )}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-24 border-r border-line bg-[var(--c-surface)] lg:block">{rail}</aside>
    </>
  );
}
