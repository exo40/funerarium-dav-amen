/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from '@/lib/supabase/server';
import { DashboardView, type DashVM } from '@/components/dash/DashboardView';
import { dateFr, fcfa } from '@/lib/format';
import { statusLabel } from '@/lib/labels';
import { describeAudit, loadAuditContext } from '@/lib/auditText';
import type { CurrentUser } from '@/lib/session';
import { eventBlock, eventRow, pct, pickActive, todayFr } from './data';

export async function DirectionDashboard({ user }: { user: CurrentUser }) {
  const sb = await createClient();
  const head = { count: 'exact' as const, head: true };
  const [{ data: events }, { data: vw }, { data: logs }, { count: nTeachers }] = await Promise.all([
    sb.from('funeral_events').select('*').neq('statut', 'brouillon').order('created_at', { ascending: false }).limit(12),
    sb.from('v_event_promotion_totals').select('event_id,nb_engagements,total_engage,total_preleve'),
    sb.from('audit_logs').select('id,actor_id,action,entity,entity_id,details,created_at').order('created_at', { ascending: false }).limit(6),
    sb.from('users').select('id', head).in('role', ['enseignant', 'ae']).eq('status', 'actif'),
  ]);
  const ctx = await loadAuditContext(sb, logs ?? []);
  const evs: any[] = events ?? [];
  const agg: Record<string, { n: number; e: number; p: number }> = {};
  (vw ?? []).forEach((v: any) => {
    const a = (agg[v.event_id] ??= { n: 0, e: 0, p: 0 });
    a.n += v.nb_engagements; a.e += v.total_engage ?? 0; a.p += v.total_preleve ?? 0;
  });
  const all = Object.values(agg).reduce((a, v) => ({ n: a.n + v.n, e: a.e + v.e, p: a.p + v.p }), { n: 0, e: 0, p: 0 });
  const ev = pickActive(evs);
  const money = (e: any) => fcfa(agg[e.id]?.e ?? 0);
  const asc = [...evs].reverse();

  const vm: DashVM = {
    greeting: `Bonjour, ${user.prenom}`,
    subtitle: `${todayFr()} · Direction`,
    hero: {
      event: eventBlock(ev),
      label: 'Total engagé · tous les événements', value: fcfa(all.e),
      progress: { value: pct(all.p, all.e), left: `${fcfa(all.p)} prélevés`, right: `${fcfa(all.e)} engagés` },
      quick: [
        { href: '/direction/evenements', label: 'Événements', icon: 'calendar' },
        { href: '/direction/archives', label: 'Archives', icon: 'archive' },
        { href: '/direction/notifications', label: 'Notifications', icon: 'bell' },
      ],
    },
    stats: [
      { label: 'Engagements', value: String(all.n) },
      { label: 'Total engagé', value: fcfa(all.e) },
      { label: 'Total prélevé', value: fcfa(all.p) },
      { label: 'Reste à prélever', value: fcfa(all.e - all.p) },
    ],
    side: {
      title: 'Événements', link: { href: '/direction/evenements', label: 'Gérer' },
      tabs: [
        { label: 'En cours', rows: evs.filter((e) => ['cotisations_en_cours', 'engagements_clotures', 'prelevements_en_cours'].includes(e.statut)).map((e) => eventRow(e, '/direction', money(e))) },
        { label: 'Terminés', rows: evs.filter((e) => ['prelevements_termines', 'archive'].includes(e.statut)).map((e) => ({ ...eventRow(e, '/direction', money(e)), href: `/direction/archives/${e.id}` })) },
      ],
      empty: 'Aucun événement.',
    },
    list: {
      title: 'Activité récente', link: { href: '/direction/archives', label: 'Archives' },
      rows: (logs ?? []).map((l: any) => {
        const { label, detail } = describeAudit(l, ctx);
        return { icon: 'clock' as const, title: label, sub: detail || undefined, amount: dateFr(l.created_at, { day: '2-digit', month: 'short', year: undefined }), tone: 'neutral' as const };
      }),
      empty: 'Aucune activité.',
    },
    chart: {
      title: 'Total engagé par événement', note: 'Du plus ancien au plus récent',
      labels: asc.map((e) => String(e.beneficiaire_nom).slice(0, 9)), values: asc.map((e) => agg[e.id]?.e ?? 0),
    },
  };
  return <DashboardView vm={vm} />;
}
