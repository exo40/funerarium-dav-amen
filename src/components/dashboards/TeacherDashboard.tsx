/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { DashboardView, type DashVM } from '@/components/dash/DashboardView';
import { dateFr, eventTitle, fcfa } from '@/lib/format';
import { statusLabel } from '@/lib/labels';
import type { CurrentUser } from '@/lib/session';
import { cumulative, eventBlock, eventRow, one, pickActive, todayFr, toneOf } from './data';

export async function TeacherDashboard({ user }: { user: CurrentUser }) {
  const sb = await createClient();
  const [{ data: events }, { data: mine }, { data: notifs }] = await Promise.all([
    sb.from('funeral_events').select('*').order('created_at', { ascending: false }).limit(10),
    sb.from('contributions')
      .select('id,montant,created_at,event_id, event:funeral_events(lien_familial,beneficiaire_nom,beneficiaire_prenom), deduction:deductions(statut)')
      .eq('teacher_id', user.id).order('created_at', { ascending: false }).limit(20),
    sb.from('notifications').select('id,titre,corps,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(4),
  ]);
  const evs: any[] = events ?? [];
  const contribs: any[] = mine ?? [];
  const ev = evs.find((e) => e.statut === 'cotisations_en_cours') ?? pickActive(evs);

  let minimum: number | null = null;
  if (ev && user.promotionId) {
    const { data: rule } = await sb.from('contribution_rules').select('montant_minimum')
      .eq('event_id', ev.id).eq('promotion_id', user.promotionId).order('version', { ascending: false }).limit(1).maybeSingle();
    minimum = rule?.montant_minimum ?? null;
  }
  const myC = ev ? contribs.find((c) => c.event_id === ev.id) : null;
  const myDed = myC ? one(myC.deduction) : null;
  const evHref = ev ? `/enseignant/evenements/${ev.id}` : '/enseignant/evenements';
  const canCommit = ev?.statut === 'cotisations_en_cours' && minimum && !myC;

  const vm: DashVM = {
    greeting: `Bonjour, ${user.prenom}`,
    subtitle: `${todayFr()} · ${user.promotion}`,
    actions: canCommit ? <Link href={evHref} className="btn-accent">Enregistrer mon engagement</Link> : undefined,
    hero: {
      event: eventBlock(ev),
      label: myC ? 'Mon engagement' : 'Minimum de ma promotion',
      value: myC ? fcfa(myC.montant) : minimum ? fcfa(minimum) : '—',
      quick: [
        { href: evHref, label: 'Engagement', icon: 'cash' },
        { href: '/enseignant/evenements', label: 'Événements', icon: 'calendar' },
        { href: '/enseignant/cotisations', label: 'Mes cotisations', icon: 'file' },
        { href: '/enseignant/notifications', label: 'Notifications', icon: 'bell' },
      ],
    },
    stats: [
      { label: 'Ma promotion', value: user.promotion },
      { label: 'Minimum', value: minimum ? fcfa(minimum) : 'À venir', sub: ev ? eventTitle(ev) : undefined },
      { label: 'Mon engagement', value: myC ? fcfa(myC.montant) : 'Pas encore' },
      { label: 'Prélèvement', value: myC ? statusLabel(myDed?.statut ?? 'en_attente') : '—' },
    ],
    side: {
      title: 'Événements',
      link: { href: '/enseignant/evenements', label: 'Voir tout' },
      tabs: [
        { label: 'En cours', rows: evs.filter((e) => e.statut === 'cotisations_en_cours').map((e) => eventRow(e, '/enseignant')) },
        { label: 'Autres', rows: evs.filter((e) => e.statut !== 'cotisations_en_cours').map((e) => eventRow(e, '/enseignant')) },
      ],
      empty: 'Aucun événement pour le moment.',
    },
    extra: {
      title: 'Notifications récentes', link: { href: '/enseignant/notifications', label: 'Voir tout' },
      rows: (notifs ?? []).map((n: any) => ({ icon: 'bell' as const, title: n.titre, sub: n.corps ?? undefined, href: '/enseignant/notifications' })),
      empty: 'Aucune notification.',
    },
    list: {
      title: 'Mes derniers engagements', link: { href: '/enseignant/cotisations', label: 'Voir tout' },
      rows: contribs.map((c) => {
        const e = one(c.event), d = one(c.deduction);
        return { icon: 'cash' as const, title: e ? eventTitle(e) : 'Événement', sub: `Engagé le ${dateFr(c.created_at)}`, amount: fcfa(c.montant), tone: toneOf(d?.statut), badge: statusLabel(d?.statut ?? 'en_attente') };
      }),
      empty: 'Aucun engagement pour le moment.',
    },
    chart: { title: 'Mes engagements (cumul)', ...cumulative(contribs.map((c) => ({ at: c.created_at, amount: c.montant }))) },
  };
  return <DashboardView vm={vm} />;
}
