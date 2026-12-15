/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { DashboardView, type DashVM } from '@/components/dash/DashboardView';
import { dateFr, eventTitle, fcfa } from '@/lib/format';
import type { CurrentUser } from '@/lib/session';
import { cumulative, eventBlock, one, pct, pickActive, sum, todayFr } from './data';

export async function AeDashboard({ user }: { user: CurrentUser }) {
  const sb = await createClient();
  const pid = user.promotionId ?? 0;
  const [{ data: members }, { data: events }, { data: rules }] = await Promise.all([
    sb.from('teacher_assignments').select('teacher:users!teacher_id(id,nom,prenom)').eq('promotion_id', pid).is('ended_at', null),
    sb.from('funeral_events').select('*').neq('statut', 'brouillon').order('created_at', { ascending: false }).limit(10),
    sb.from('contribution_rules').select('event_id,montant_minimum,version,published_at').eq('promotion_id', pid).order('published_at', { ascending: false }),
  ]);
  const evs: any[] = events ?? [];
  const ev = pickActive(evs);
  const team: any[] = (members ?? []).map((m: any) => one(m.teacher)).filter(Boolean);
  const { data: cs } = ev ? await sb.from('contributions').select('teacher_id,montant,created_at').eq('event_id', ev.id).eq('promotion_id', pid) : { data: [] as any[] };
  const contribs: any[] = cs ?? [];
  const engagedIds = new Set(contribs.map((c) => c.teacher_id));
  const name = new Map(team.map((t) => [t.id, `${t.nom} ${t.prenom}`]));
  const total = sum(contribs.map((c) => c.montant));
  const byEvent = new Map(evs.map((e) => [e.id, e]));
  const published: any[] = rules ?? [];
  const todo = evs.filter((e) => e.statut === 'cotisations_en_cours' && !published.some((r) => r.event_id === e.id));
  const curMin = ev ? published.find((r) => r.event_id === ev.id) : null;
  const rate = team.length ? Math.round((engagedIds.size / team.length) * 100) : 0;

  const vm: DashVM = {
    greeting: `Bonjour, ${user.prenom}`,
    subtitle: `${todayFr()} · AE ${user.promotion}`,
    actions: todo.length ? <Link href={`/ae/evenements/${todo[0].id}`} className="btn-accent">Définir le montant</Link> : undefined,
    hero: {
      event: eventBlock(ev),
      label: 'Total engagé · ma promotion', value: fcfa(total),
      progress: { value: rate, left: `${engagedIds.size} engagé${engagedIds.size > 1 ? 's' : ''}`, right: `${team.length} enseignants` },
      quick: [
        { href: todo.length ? `/ae/evenements/${todo[0].id}` : '/ae/cotisations', label: 'Montant minimum', icon: 'cash' },
        { href: '/ae/promotion', label: 'Ma promotion', icon: 'users' },
        { href: '/ae/evenements', label: 'Événements', icon: 'calendar' },
        { href: '/ae/notifications', label: 'Notifications', icon: 'bell' },
      ],
    },
    stats: [
      { label: 'Enseignants', value: String(team.length), sub: 'dans la promotion' },
      { label: 'Engagements', value: String(engagedIds.size), sub: ev ? 'événement en cours' : undefined },
      { label: 'Participation', value: `${rate} %` },
      { label: 'Minimum', value: curMin ? fcfa(curMin.montant_minimum) : 'À définir' },
    ],
    side: {
      title: 'Montants minimums', link: { href: '/ae/cotisations', label: 'Voir tout' },
      tabs: [
        { label: 'À faire', rows: todo.map((e) => ({ icon: 'calendar' as const, title: eventTitle(e), sub: 'Minimum non publié', badge: 'À définir', href: `/ae/evenements/${e.id}` })) },
        { label: 'Publiés', rows: published.map((r) => ({ icon: 'cash' as const, title: byEvent.get(r.event_id) ? eventTitle(byEvent.get(r.event_id)) : 'Événement', sub: `Publié le ${dateFr(r.published_at)}`, amount: fcfa(r.montant_minimum), badge: `v${r.version}` })) },
      ],
      empty: 'Rien à afficher.',
    },
    people: {
      title: 'Ma promotion', link: { href: '/ae/promotion', label: 'Suivi' },
      items: team.map((t) => ({ name: `${t.nom} ${t.prenom}`, ring: engagedIds.has(t.id) ? ('ok' as const) : ('wait' as const) })),
      empty: 'Aucun enseignant.',
    },
    list: {
      title: 'Derniers engagements', link: { href: '/ae/promotion', label: 'Voir tout' },
      rows: [...contribs].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).map((c) => ({
        icon: 'cash' as const, title: name.get(c.teacher_id) ?? 'Enseignant', sub: dateFr(c.created_at), amount: fcfa(c.montant), tone: 'ok' as const,
      })),
      empty: 'Aucun engagement pour le moment.',
    },
    chart: { title: 'Engagements de la promotion (cumul)', ...cumulative(contribs.map((c) => ({ at: c.created_at, amount: c.montant }))) },
  };
  return <DashboardView vm={vm} />;
}
