import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { Flash } from '@/components/pages/common';
import { Avatar, RowList, type Row } from './Rows';
import { SideTabs } from './SideTabs';
import { AreaChart } from './AreaChart';
import type { IconName } from '@/lib/roles';

export type DashVM = {
  greeting: string;
  subtitle: string;
  actions?: React.ReactNode;
  hero: {
    event: { title: string; status: string; facts: [string, string][] } | null;
    label: string; value: string;
    progress?: { value: number; left: string; right: string };
    quick: { href: string; label: string; icon: IconName }[];
  };
  stats?: { label: string; value: string; sub?: string }[];
  side: { title: string; link?: { href: string; label: string }; tabs: { label: string; rows: Row[] }[]; empty?: string };
  people?: { title: string; link?: { href: string; label: string }; items: { name: string; ring?: 'ok' | 'wait' | 'none' }[]; empty?: string };
  extra?: { title: string; link?: { href: string; label: string }; rows: Row[]; empty?: string };
  list: { title: string; link?: { href: string; label: string }; rows: Row[]; empty?: string };
  chart: { title: string; note?: string; labels: string[]; values: number[] };
};

function Panel({ title, link, children }: { title: string; link?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="card min-w-0 p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-sans text-base font-semibold">{title}</h2>
        {link && <Link href={link.href} className="text-xs font-semibold text-[var(--c-accent-text)] hover:underline">{link.label}</Link>}
      </div>
      {children}
    </section>
  );
}

export function DashboardView({ vm }: { vm: DashVM }) {
  const { hero } = vm;
  const m = hero.value.match(/^(.*) F$/);
  const money = { main: m ? m[1] : hero.value, unit: m ? 'FCFA' : '' };
  return (
    <div>
      <Flash />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold tracking-tight">{vm.greeting}</h1>
          <p className="mt-1 text-sm text-ink-soft">{vm.subtitle}</p>
        </div>
        {vm.actions && <div className="flex flex-wrap items-center gap-3">{vm.actions}</div>}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {/* ---------- Synthèse ---------- */}
          <section className="hero rounded-2xl border border-line p-6 sm:p-8">
            <div className="grid gap-8 md:grid-cols-2 md:gap-0">
              <div className="min-w-0 md:border-r md:border-line md:pr-8">
                <div className="flex items-center gap-3">
                  <Logo size={34} />
                  <p className="text-sm font-semibold text-ink-soft">{hero.event ? 'Événement en cours' : 'Aucun événement en cours'}</p>
                </div>
                {hero.event ? (
                  <>
                    <h2 className="mt-4 font-serif text-2xl font-bold leading-snug">{hero.event.title}</h2>
                    <dl className="mt-5 grid grid-cols-2 gap-4">
                      {hero.event.facts.map(([k, v]) => (
                        <div key={k}><dt className="text-xs text-ink-soft">{k}</dt><dd className="mt-0.5 text-sm font-semibold">{v}</dd></div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <p className="mt-4 text-sm text-ink-soft">Les cotisations apparaîtront ici dès l’ouverture d’un événement.</p>
                )}
              </div>

              <div className="min-w-0 md:pl-8">
                <p className="text-sm text-ink-soft">{hero.label}</p>
                <p className="mt-1 truncate text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl">
                  {money.main}{money.unit && <span className="ml-2 text-base font-medium text-ink-soft">{money.unit}</span>}
                </p>
                {hero.progress && (
                  <div className="mt-4">
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--c-line)]" role="progressbar" aria-valuenow={hero.progress.value} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full bg-[var(--c-accent)]" style={{ width: `${hero.progress.value}%` }} />
                    </div>
                    <div className="mt-1.5 flex justify-between gap-3 text-xs text-ink-soft"><span>{hero.progress.left}</span><span>{hero.progress.right}</span></div>
                  </div>
                )}
                <div className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(64px,1fr))] gap-3">
                  {hero.quick.map((q) => (
                    <Link key={q.label} href={q.href} className="group flex flex-col items-center gap-1.5 text-center text-[11px] text-ink-soft">
                      <span className="grid h-11 w-11 place-items-center rounded-xl border border-[var(--c-border)] text-[var(--c-heading)] transition group-hover:border-[var(--c-accent)] group-hover:bg-[var(--c-accent-soft)]">
                        <Icon name={q.icon} />
                      </span>
                      <span className="leading-tight">{q.label}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {vm.stats && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {vm.stats.map((s) => (
                <div key={s.label} className="card min-w-0 p-4">
                  <p className="text-xs text-ink-soft">{s.label}</p>
                  <p className="mt-1 truncate text-xl font-semibold tabular-nums">{s.value}</p>
                  {s.sub && <p className="truncate text-xs text-ink-soft">{s.sub}</p>}
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title={vm.list.title} link={vm.list.link}><RowList rows={vm.list.rows.slice(0, 6)} empty={vm.list.empty} /></Panel>
            <Panel title={vm.chart.title}>
              <AreaChart labels={vm.chart.labels} values={vm.chart.values} label={vm.chart.title} />
              {vm.chart.note && <p className="mt-2 text-xs text-ink-soft">{vm.chart.note}</p>}
            </Panel>
          </div>
        </div>

        <div className="min-w-0 space-y-5">
          <Panel title={vm.side.title} link={vm.side.link}><SideTabs tabs={vm.side.tabs} empty={vm.side.empty} /></Panel>
          {vm.people && (
            <Panel title={vm.people.title} link={vm.people.link}>
              {vm.people.items.length ? (
                <div className="flex flex-wrap gap-3 pl-1 pt-1">
                  {vm.people.items.slice(0, 8).map((p, i) => <Avatar key={`${p.name}-${i}`} name={p.name} ring={p.ring} />)}
                  {vm.people.items.length > 8 && <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--c-soft)] text-xs font-semibold text-ink-soft">+{vm.people.items.length - 8}</span>}
                </div>
              ) : <p className="py-4 text-center text-sm text-ink-soft">{vm.people.empty ?? 'Personne pour le moment.'}</p>}
            </Panel>
          )}
          {vm.extra && <Panel title={vm.extra.title} link={vm.extra.link}><RowList rows={vm.extra.rows.slice(0, 4)} empty={vm.extra.empty} /></Panel>}
        </div>
      </div>
    </div>
  );
}
