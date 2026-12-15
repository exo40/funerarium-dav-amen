import { initials } from '@/lib/format';
import { ROLE_LABEL, type Role } from '@/lib/roles';
import { PageTitle } from './PageTitle';
import { ThemeToggle } from './ThemeToggle';

export function Topbar({ prenom, nom, role, promotion, bell }: { prenom: string; nom: string; role: Role; promotion: string; bell?: React.ReactNode }) {
  const roleText = role === 'ae' ? `AE · ${promotion}` : ROLE_LABEL[role];
  return (
    <header className="sticky top-0 z-20 flex h-[60px] items-center justify-between gap-4 border-b border-line bg-[var(--c-surface)]/90 px-4 pl-16 backdrop-blur sm:px-8 lg:pl-8">
      <PageTitle role={role} />
      <div className="flex items-center gap-2 sm:gap-3">
        <ThemeToggle />
        {bell}
        <span className="mx-1 hidden h-6 w-px bg-[var(--c-line)] sm:block" />
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--c-accent-soft)] text-sm font-bold text-[var(--c-accent-text)]">
            {initials(prenom, nom)}
          </span>
          <div className="hidden text-right leading-tight sm:block">
            <p className="text-sm font-semibold">{nom} {prenom}</p>
            <p className="text-xs text-ink-soft">{roleText}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
