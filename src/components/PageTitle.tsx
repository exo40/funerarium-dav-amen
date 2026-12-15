'use client';
import { usePathname } from 'next/navigation';
import { NAV, type Role } from '@/lib/roles';

export function PageTitle({ role }: { role: Role }) {
  const pathname = usePathname();
  const items = NAV[role];
  const home = items[0].href;
  const item = [...items].sort((a, b) => b.href.length - a.href.length)
    .find((i) => (i.href === home ? pathname === home : pathname.startsWith(i.href)));
  return <span className="text-base font-semibold">{item?.label ?? ''}</span>;
}
