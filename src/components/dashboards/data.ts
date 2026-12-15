/* eslint-disable @typescript-eslint/no-explicit-any */
import { dateFr, eventTitle } from '@/lib/format';
import { statusLabel } from '@/lib/labels';
import type { Row, Tone } from '@/components/dash/Rows';

export const IN_PROGRESS = ['cotisations_en_cours', 'engagements_clotures', 'prelevements_en_cours'];
export const pickActive = (events: any[]) => events.find((e) => IN_PROGRESS.includes(e.statut)) ?? events[0] ?? null;
export const one = (r: any) => (Array.isArray(r) ? r[0] ?? null : r);
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const todayFr = () => {
  const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Porto-Novo' });
  return d.charAt(0).toUpperCase() + d.slice(1);
};
export const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);
export const eventBlock = (e: any) => e && ({
  title: eventTitle(e),
  status: statusLabel(e.statut),
  facts: [['Date du décès', dateFr(e.date_deces)], ['Date limite de cotisation', dateFr(e.date_limite)], ['Statut', statusLabel(e.statut)]] as [string, string][],
});

export const eventRow = (e: any, base: string, amount?: string): Row => ({
  icon: 'calendar', title: eventTitle(e), sub: `Date limite : ${dateFr(e.date_limite)}`, badge: statusLabel(e.statut), amount, href: `${base}/evenements/${e.id}`,
});

export const toneOf = (statut?: string): Tone =>
  statut === 'preleve' || statut === 'corrige' ? 'ok' : statut === 'non_preleve' ? 'ko' : statut === 'annule' ? 'neutral' : 'wait';

/** Cumul par jour : [{at, amount}] -> labels « 24/11 » + valeurs cumulées */
export function cumulative(items: { at: string | null; amount: number }[]) {
  const sorted = items.filter((i) => i.at).sort((a, b) => new Date(a.at!).getTime() - new Date(b.at!).getTime());
  const map = new Map<string, number>();
  let run = 0;
  for (const i of sorted) {
    run += i.amount;
    map.set(new Date(i.at!).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'Africa/Porto-Novo' }), run);
  }
  return { labels: [...map.keys()], values: [...map.values()] };
}
