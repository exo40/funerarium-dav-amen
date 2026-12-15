/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { DashboardView, type DashVM } from '@/components/dash/DashboardView';
import { dateFr, fcfa } from '@/lib/format';
import { statusLabel } from '@/lib/labels';
import { describeAudit, loadAuditContext } from '@/lib/auditText';
import type { CurrentUser } from '@/lib/session';
import { cumulative, eventBlock, eventRow, pct, pickActive, sum, todayFr } from './data';

export async function AdminDashboard({ user }: { user: CurrentUser }) {
  const sb = await createClient();
  const head = { count: 'exact' as const, head: true };
  const [teachers, pending, workshops, promos, aes, pendingRows, logs, eventsRes] = await Promise.all([
    sb.from('users').select('id', head).in('role', ['enseignant', 'ae']),
    sb.from('users').select('id', head).eq('status', 'en_attente'),
    sb.from('workshops').select('id', head).eq('actif', true),
    sb.from('promotions').select('id', head),
    sb.from('ae_assignments').select('id', head).is('ended_at', null),
    sb.from('users').select('id,nom,prenom, ta:teacher_assignments!teacher_id(ended_at, promotion:promotions(niveau, workshop:workshops(nom)))')
      .eq('status', 'en_attente').order('created_at', { ascending: false }).limit(8),
    sb.from('audit_logs').select('id,actor_id,action,entity,entity_id,details,created_at').order('created_at', { ascending: false }).limit(6),
    sb.from('funeral_events').select('*').neq('statut', 'brouillon').order('created_at', { ascending: false }).limit(10),
  ]);
  const evs: any[] = eventsRes.data ?? [];
  const ev = pickActive(evs);
  const [{ data: tot }, { data: cs }, ctx] = await Promise.all([
    ev ? sb.from('v_event_promotion_totals').select('total_engage,nb_engagements').eq('event_id', ev.id) : Promise.resolve({ data: [] as any[] }),
    ev ? sb.from('contributions').select('montant,created_at').eq('event_id', ev.id) : Promise.resolve({ data: [] as any[] }),
    loadAuditContext(sb, logs.data ?? []),
  ]);
  const engaged = sum((tot ?? []).map((t: any) => t.total_engage ?? 0));
  const nbEng = sum((tot ?? []).map((t: any) => t.nb_engagements ?? 0));
  const withoutAe = (promos.count ?? 0) - (aes.count ?? 0);
  const pend: any[] = pendingRows.data ?? [];

  const vm: DashVM = {
    greeting: `Bonjour, ${user.prenom}`,
    subtitle: `${todayFr()} · Administration`,
    actions: <Link href="/admin/evenements" className="btn-accent"><Plus className="h-4 w-4" aria-hidden /> Nouvel événement</Link>,
    hero: {
      event: eventBlock(ev),
      label: ev ? 'Total engagé · événement en cours' : 'Total engagé', value: fcfa(engaged),
      progress: ev ? { value: pct(nbEng, teachers.count ?? 0), left: `${nbEng} engagement${nbEng > 1 ? 's' : ''}`, right: `${teachers.count ?? 0} enseignants` } : undefined,
      quick: [
        { href: '/admin/evenements', label: 'Événements', icon: 'calendar' },
        { href: '/admin/comptes', label: 'Enseignants', icon: 'users' },
        { href: '/admin/affectation-ae', label: 'Affecter les AE', icon: 'shield' },
        { href: '/admin/audit', label: 'Journal', icon: 'clock' },
      ],
    },
    stats: [
      { label: 'Enseignants', value: String(teachers.count ?? 0), sub: 'comptes' },
      { label: 'À vérifier', value: String(pending.count ?? 0), sub: 'inscriptions' },
      { label: 'Ateliers et filières', value: String(workshops.count ?? 0) },
      { label: 'Promotions sans AE', value: String(withoutAe), sub: `sur ${promos.count ?? 0}` },
    ],
    side: {
      title: 'Événements', link: { href: '/admin/evenements', label: 'Gérer' },
      tabs: [
        { label: 'En cours', rows: evs.filter((e) => ['cotisations_en_cours', 'engagements_clotures', 'prelevements_en_cours'].includes(e.statut)).map((e) => eventRow(e, '/admin')) },
        { label: 'Terminés', rows: evs.filter((e) => ['prelevements_termines', 'archive'].includes(e.statut)).map((e) => eventRow(e, '/admin')) },
      ],
      empty: 'Aucun événement.',
    },
    people: {
      title: `Inscriptions à vérifier (${pending.count ?? 0})`, link: { href: '/admin/comptes?statut=en_attente', label: 'Examiner' },
      items: pend.map((u) => ({ name: `${u.nom} ${u.prenom}`, ring: 'wait' as const })),
      empty: 'Aucune inscription en attente.',
    },
    list: {
      title: 'Activité récente', link: { href: '/admin/audit', label: 'Journal' },
      rows: (logs.data ?? []).map((l: any) => {
        const { label, detail } = describeAudit(l, ctx);
        return { icon: 'clock' as const, title: label, sub: detail || undefined, amount: dateFr(l.created_at, { day: '2-digit', month: 'short', year: undefined }), tone: 'neutral' as const };
      }),
      empty: 'Aucune activité.',
    },
    chart: { title: 'Engagements (cumul)', note: ev ? 'Événement en cours' : undefined, ...cumulative((cs ?? []).map((c: any) => ({ at: c.created_at, amount: c.montant }))) },
  };
  return <DashboardView vm={vm} />;
}
