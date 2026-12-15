import Link from 'next/link';
import { Icon } from '@/components/Icon';
import type { IconName } from '@/lib/roles';

export type Tone = 'ok' | 'wait' | 'ko' | 'neutral';
export type Row = { icon?: IconName; title: string; sub?: string; amount?: string; tone?: Tone; badge?: string; href?: string };

const TONE: Record<Tone, string> = {
  ok: 'text-emerald-600 dark:text-emerald-400',
  wait: 'text-amber-600 dark:text-amber-400',
  ko: 'text-red-600 dark:text-red-400',
  neutral: '',
};

export function RowItem({ r }: { r: Row }) {
  const body = (
    <div className="flex items-center gap-3 py-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--c-soft)] text-[var(--c-heading)] dark:text-[var(--c-accent-text)]">
        {r.icon ? <Icon name={r.icon} /> : <span className="text-sm font-bold">{r.title.charAt(0)}</span>}
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-semibold leading-snug">{r.title}</p>
        {r.sub && <p className="truncate text-xs text-ink-soft">{r.sub}</p>}
      </div>
      <div className="shrink-0 text-right">
        {r.amount && <p className={`text-sm font-semibold tabular-nums ${TONE[r.tone ?? 'neutral']}`}>{r.amount}</p>}
        {r.badge && <p className="text-[11px] text-ink-soft">{r.badge}</p>}
      </div>
    </div>
  );
  return r.href ? <Link href={r.href} className="-mx-2 block rounded-xl px-2 hover:bg-[var(--c-soft)]">{body}</Link> : body;
}

export function RowList({ rows, empty = 'Rien à afficher pour le moment.' }: { rows: Row[]; empty?: string }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-ink-soft">{empty}</p>;
  return <ul className="divide-y divide-line">{rows.map((r, i) => <li key={`${r.title}-${i}`}><RowItem r={r} /></li>)}</ul>;
}

const COLORS = ['#0e5a31', '#15693a', '#0b4a28', '#2f6b4f', '#3d5a4a', '#1f6a52'];
export function Avatar({ name, ring }: { name: string; ring?: 'ok' | 'wait' | 'none' }) {
  const words = name.trim().split(/\s+/);
  const ini = ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?';
  const color = COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const ringCls = ring === 'ok' ? 'ring-emerald-500' : ring === 'wait' ? 'ring-amber-400' : 'ring-transparent';
  return (
    <span title={name} className={`grid h-11 w-11 place-items-center rounded-full text-sm font-bold text-white ring-2 ring-offset-2 ring-offset-[var(--c-surface)] ${ringCls}`} style={{ background: color }}>
      {ini}
    </span>
  );
}
