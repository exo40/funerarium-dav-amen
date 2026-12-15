/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { DashboardView, type DashVM } from '@/components/dash/DashboardView';
import { EventStatusForm, getPromos, totals } from '@/components/pages/common';
import { dateFr, fcfa } from '@/lib/format';
import { statusLabel } from '@/lib/labels';
import type { CurrentUser } from '@/lib/session';
import { cumulative, eventBlock, one, pct, pickActive, todayFr } from './data';

export async function ComptableDashboard({ user }: { user: CurrentUser }) {
  const sb = await createClient();
  const head = { count: 'exact' as const, head: true };
  const [{ data: events }, { count: nTeachers }, promos] = await Promise.all([
    sb.from('funeral_events').select('*').neq('statut', 'brouillon').order('created_at', { ascending: false }).limit(10),
    sb.from('users').select('id', head).in('role', ['enseignant', 'ae']).eq('status', 'actif'),
    getPromos(sb),
  ]);
  const ev = pickActive(events ?? []);
  const { data } = ev
    ? await sb.from('deductions').select('montant,statut,confirmed_at,promotion_id,teacher:users!teacher_id(nom,prenom)').eq('event_id', ev.id).limit(1000)
    : { data: [] as any[] };
  const rows: any[] = data ?? [];
  const t = totals(rows);
  const nm = (r: any) => `${one(r.teacher)?.nom ?? ''} ${one(r.teacher)?.prenom ?? ''}`.trim();
  const byPromo = new Map<number, any[]>();
  rows.forEach((r) => { (byPromo.get(r.promotion_id) ?? byPromo.set(r.promotion_id, []).get(r.promotion_id)!).push(r); });
  const done = rows.filter((r) => ['preleve', 'corrige'].includes(r.statut) && r.confirmed_at);
  const waiting = rows.filter((r) => r.statut === 'en_attente');
  const compta = ev ? `/comptable/comptabilite?event=${ev.id}` : '/comptable/comptabilite';

  const vm: DashVM = {
    greeting: `Bonjour, ${user.prenom}`,
    subtitle: `${todayFr()} · Comptabilité`,
    actions: ev ? (
      <>
        <Link href={compta} className="btn-primary">Confirmer les prélèvements</Link>
        <EventStatusForm event={ev} path="/comptable" only={['prelevements_en_cours', 'prelevements_termines']} />
      </>
    ) : undefined,
    hero: {
      event: eventBlock(ev),
      label: 'Reste à prélever', value: fcfa(t.reste),
      progress: { value: pct(t.preleve, t.engaged), left: `${fcfa(t.preleve)} prélevés`, right: `${fcfa(t.engaged)} engagés` },
      quick: [
        { href: compta, label: 'Prélèvements', icon: 'calculator' },
        { href: '/comptable/documents', label: 'Documents', icon: 'file' },
        { href: '/comptable/historique', label: 'Historique', icon: 'archive' },
        { href: '/comptable/enseignants', label: 'Enseignants', icon: 'users' },
      ],
    },
    stats: [
      { label: 'Enseignants concernés', value: String(nTeachers ?? 0) },
      { label: 'Engagements', value: String(t.n), sub: fcfa(t.engaged) },
      { label: 'Total prélevé', value: fcfa(t.preleve) },
      { label: 'Reste à prélever', value: fcfa(t.reste) },
    ],
    side: {
      title: 'Répartition', link: { href: compta, label: 'Détail' },
      tabs: [
        {
          label: 'Par promotion',
          rows: [...byPromo.entries()].map(([p, rs]) => ({ p, rs, tt: totals(rs) })).sort((a, b) => b.tt.reste - a.tt.reste).map(({ p, rs, tt }) => ({
            icon: 'layers' as const, title: promos[p]?.label ?? '—', sub: `${rs.length} engagement${rs.length > 1 ? 's' : ''}`, amount: fcfa(tt.reste), tone: tt.reste > 0 ? ('wait' as const) : ('ok' as const), badge: 'à prélever',
          })),
        },
        {
          label: 'Par atelier',
          rows: Object.entries(rows.reduce((a: Record<string, any[]>, r) => { (a[promos[r.promotion_id]?.atelier ?? '—'] ??= []).push(r); return a; }, {}))
            .map(([k, rs]) => ({ k, rs, tt: totals(rs) })).sort((a, b) => b.tt.reste - a.tt.reste).map(({ k, rs, tt }) => ({
              icon: 'layers' as const, title: k, sub: `${rs.length} engagement${rs.length > 1 ? 's' : ''}`, amount: fcfa(tt.reste), tone: tt.reste > 0 ? ('wait' as const) : ('ok' as const), badge: 'à prélever',
            })),
        },
      ],
      empty: 'Aucun engagement.',
    },
    people: {
      title: `À prélever (${waiting.length})`, link: { href: compta, label: 'Voir' },
      items: waiting.map((r) => ({ name: nm(r), ring: 'wait' as const })), empty: 'Tout est prélevé.',
    },
    list: {
      title: 'Derniers prélèvements confirmés', link: { href: compta, label: 'Voir tout' },
      rows: [...done].sort((a, b) => +new Date(b.confirmed_at) - +new Date(a.confirmed_at)).map((r) => ({
        icon: 'calculator' as const, title: nm(r), sub: `${promos[r.promotion_id]?.label ?? ''} · ${dateFr(r.confirmed_at)}`, amount: fcfa(r.montant), tone: 'ok' as const,
      })),
      empty: 'Aucun prélèvement confirmé pour le moment.',
    },
    chart: { title: 'Prélèvements confirmés (cumul)', ...cumulative(done.map((r) => ({ at: r.confirmed_at, amount: r.montant }))) },
  };
  return <DashboardView vm={vm} />;
}
