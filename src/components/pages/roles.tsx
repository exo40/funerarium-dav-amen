/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from 'next/link';
import { Pending } from '@/components/Pending';
import { createClient } from '@/lib/supabase/server';
import { PageHeader } from '../PageHeader';
import { StatCard } from '../StatCard';
import { StatusBadge } from '../StatusBadge';
import { DeductCheck } from '../DeductCheck';
import { Flash, Table, getPromos, one, totals, TotalsCards, EventStatusForm, pdfLink, type SP } from './common';
import { dateFr, eventTitle, fcfa, NIVEAU_LABEL } from '@/lib/format';
import type { CurrentUser } from '@/lib/session';
import { statusLabel } from '@/lib/labels';

const head = { count: 'exact' as const, head: true };

export async function AePromotion({ user, sp }: { user: CurrentUser; sp: SP }) {
  const sb = await createClient();
  const { data: events } = await sb.from('funeral_events').select('*').neq('statut', 'brouillon').order('created_at', { ascending: false });
  const ev = events?.find((e: any) => e.id === sp.event) ?? events?.[0];
  const { data: members } = await sb.from('teacher_assignments').select('teacher:users!teacher_id(id,nom,prenom)').eq('promotion_id', user.promotionId ?? 0).is('ended_at', null);
  const { data: cs } = ev ? await sb.from('contributions').select('teacher_id,montant').eq('event_id', ev.id).eq('promotion_id', user.promotionId ?? 0) : { data: [] };
  const amt: Record<string, number> = Object.fromEntries((cs ?? []).map((c: any) => [c.teacher_id, c.montant]));
  const list = (members ?? []).map((m: any) => one(m.teacher)).filter(Boolean).sort((a: any, b: any) => a.nom.localeCompare(b.nom));
  return (
    <>
      <PageHeader title="Suivi de ma promotion" subtitle={user.promotion} />
      <form className="mb-4"><select name="event" defaultValue={ev?.id} className="input max-w-md" aria-label="Événement">
        {events?.map((e: any) => <option key={e.id} value={e.id}>{eventTitle(e)}</option>)}</select>
        <Pending className="btn-outline btn-sm ml-2">Afficher</Pending></form>
      <Table heads={['Enseignant', 'Engagement']} n={list.length}>
        {list.map((t: any) => <tr key={t.id}><td className="td font-bold">{t.nom} {t.prenom}</td>
          <td className="td">{amt[t.id] ? fcfa(amt[t.id]) : <span className="badge-wait">Pas encore</span>}</td></tr>)}
      </Table>
    </>
  );
}

export async function AeCotisations({ user, sp }: { user: CurrentUser; sp: SP }) {
  const sb = await createClient();
  const { data: events } = await sb.from('funeral_events').select('*').eq('statut', 'cotisations_en_cours');
  const { data: rules } = await sb.from('contribution_rules').select('event_id,montant_minimum').eq('promotion_id', user.promotionId ?? 0);
  const min: Record<string, number> = Object.fromEntries((rules ?? []).map((r: any) => [r.event_id, r.montant_minimum]));
  return (
    <>
      <PageHeader title="Cotisations" subtitle="Montant minimum de ma promotion pour les événements en cours" />
      <Flash sp={sp} />
      <Table heads={['Événement', 'Minimum publié', '']} n={events?.length ?? 0} empty="Aucune cotisation en cours.">
        {events?.map((e: any) => <tr key={e.id}><td className="td font-bold">{eventTitle(e)}</td>
          <td className="td">{min[e.id] ? fcfa(min[e.id]) : <span className="badge-wait">À définir</span>}</td>
          <td className="td text-right"><Link href={`/ae/evenements/${e.id}`} className="btn-outline btn-sm">{min[e.id] ? 'Voir' : 'Définir'}</Link></td></tr>)}
      </Table>
    </>
  );
}

const FILTERS = [['', 'Tous'], ['en_attente', 'En attente'], ['preleve', 'Prélevés'], ['non_preleve', 'Non prélevés'], ['annule,corrige', 'Annulés / corrigés']];

export async function Comptabilite({ sp }: { sp: SP }) {
  const sb = await createClient();
  const { data: events } = await sb.from('funeral_events').select('*').neq('statut', 'brouillon').order('created_at', { ascending: false });
  const ev = events?.find((e: any) => e.id === sp.event) ?? events?.find((e: any) => e.statut === 'prelevements_en_cours') ?? events?.[0];
  if (!ev) return <><PageHeader title="Confirmation des prélèvements" /><p className="card p-6 text-sm text-ink-soft">Aucun événement.</p></>;
  const promos = await getPromos(sb);
  const { data: ws } = await sb.from('workshops').select('id,nom').order('category_id').order('numero');
  const ids = Object.entries(promos).filter(([, p]) => (!sp.atelier || p.workshop_id === Number(sp.atelier)) && (!sp.niveau || p.niveau === sp.niveau)).map(([i]) => Number(i));
  let q = sb.from('deductions').select('id,montant,statut,promotion_id,teacher:users!teacher_id(nom,prenom)').eq('event_id', ev.id).in('promotion_id', ids);
  if (sp.statut) q = q.in('statut', sp.statut.split(','));
  const [{ data }, { data: all }, { data: rl }] = await Promise.all([
    q.limit(1000),
    sb.from('deductions').select('montant,statut').eq('event_id', ev.id),
    sb.from('contribution_rules').select('promotion_id,montant_minimum,version').eq('event_id', ev.id).order('version'),
  ]);
  const minOf: Record<number, number> = {};
  (rl ?? []).forEach((r: any) => { minOf[r.promotion_id] = r.montant_minimum; });
  const rows = (data ?? []).sort((a: any, b: any) => (one(a.teacher)?.nom ?? '').localeCompare(one(b.teacher)?.nom ?? ''));
  const open = ev.statut === 'prelevements_en_cours';
  const path = `/comptable/comptabilite?event=${ev.id}`;
  const qs = (o: Record<string, string>) => '?' + new URLSearchParams({ event: ev.id, ...(sp.atelier ? { atelier: sp.atelier } : {}), ...(sp.niveau ? { niveau: sp.niveau } : {}), ...(sp.statut ? { statut: sp.statut } : {}), ...o } as any).toString();
  return (
    <>
      <PageHeader title="Confirmation des prélèvements" subtitle={eventTitle(ev)} action={<a href={pdfLink(ev.id, 'prelevements')} target="_blank" className="btn-outline">Exporter en PDF</a>} />
      <Flash sp={sp} />
      <TotalsCards t={totals(all ?? [])} />
      <form className="mb-4 grid gap-3 sm:grid-cols-4">
        <select name="event" aria-label="Événement" defaultValue={ev.id} className="input">{events?.map((e: any) => <option key={e.id} value={e.id}>{eventTitle(e)}</option>)}</select>
        <select name="atelier" aria-label="Atelier ou filière" defaultValue={sp.atelier ?? ''} className="input"><option value="">Tous les ateliers</option>{ws?.map((w: any) => <option key={w.id} value={w.id}>{w.nom}</option>)}</select>
        <select name="niveau" aria-label="Promotion" defaultValue={sp.niveau ?? ''} className="input"><option value="">Toutes les promotions</option>{Object.entries(NIVEAU_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <Pending className="btn-outline">Filtrer</Pending>
      </form>
      <div className="mb-4 flex flex-wrap gap-2">{FILTERS.map(([k, l]) => (
        <Link key={k} href={qs({ statut: k })} className={`rounded-full border px-4 py-1.5 text-sm ${(sp.statut ?? '') === k ? 'border-brand-900 bg-brand-900 text-white' : 'border-line bg-white'}`}>{l}</Link>))}</div>
      <Table heads={['Prélevé ?', 'Enseignant', 'Promotion', 'Minimum', 'Engagé', 'Statut']} n={rows.length}>
        {rows.map((d: any) => (
          <tr key={d.id}><td className="td">{open && d.statut !== 'annule' ? <DeductCheck id={d.id} checked={['preleve', 'corrige'].includes(d.statut)} status={d.statut} label={`${one(d.teacher)?.nom} ${one(d.teacher)?.prenom} — ${fcfa(d.montant)}`} path={path} /> : '—'}</td>
            <td className="td font-bold">{one(d.teacher)?.nom} {one(d.teacher)?.prenom}</td><td className="td">{promos[d.promotion_id]?.label}</td>
            <td className="td text-ink-soft">{minOf[d.promotion_id] ? fcfa(minOf[d.promotion_id]) : '—'}</td>
            <td className="td">{fcfa(d.montant)}</td><td className="td"><StatusBadge status={d.statut} /></td></tr>))}
      </Table>
      <p className="notice mt-4">{open ? 'Cochez uniquement après la retenue réellement effectuée sur le salaire.' : 'Les prélèvements ne sont pas ouverts pour cet événement (statut : ' + statusLabel(ev.statut) + ').'}</p>
    </>
  );
}

export async function Documents({ sp }: { sp: SP }) {
  const sb = await createClient();
  const { data: events } = await sb.from('funeral_events').select('id,lien_familial,beneficiaire_nom,beneficiaire_prenom').neq('statut', 'brouillon').order('created_at', { ascending: false });
  const { data: ws } = await sb.from('workshops').select('id,nom').order('category_id').order('numero');
  const ev = events?.find((e: any) => e.id === sp.event) ?? events?.[0];
  const scope = sp.scope || 'etablissement';
  const TYPES = [['global', 'Rapport global'], ['engagements', 'État des engagements'], ['prelevements', 'État des prélèvements'], ['bilan', 'Bilan final']];
  return (
    <>
      <PageHeader title="Documents PDF" subtitle="Consulter, télécharger et imprimer" />
      <form className="mb-5 grid gap-3 sm:grid-cols-3">
        <select name="event" aria-label="Événement" defaultValue={ev?.id} className="input">{events?.map((e: any) => <option key={e.id} value={e.id}>{eventTitle(e)}</option>)}</select>
        <select name="scope" aria-label="Portée" defaultValue={scope} className="input"><option value="etablissement">Tout l’établissement</option>
          {ws?.map((w: any) => <option key={w.id} value={`workshop:${w.id}`}>Atelier : {w.nom}</option>)}</select>
        <Pending className="btn-outline">Appliquer</Pending>
      </form>
      {ev ? <div className="grid gap-4 sm:grid-cols-2">{TYPES.map(([t, l]) => (
        <div key={t} className="card p-5"><p className="font-bold text-brand-900">{l}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={pdfLink(ev.id, t, scope)} target="_blank" className="btn-outline btn-sm">Aperçu</a>
            <form method="post" action="/api/pdf" target="_blank">
              <input type="hidden" name="event" value={ev.id} /><input type="hidden" name="type" value={t} /><input type="hidden" name="scope" value={scope} />
              <Pending className="btn-primary btn-sm">Générer et archiver</Pending></form>
          </div></div>))}</div>
        : <p className="card p-6 text-sm text-ink-soft">Aucun événement.</p>}
    </>
  );
}

export async function TeachersList({ sp }: { sp: SP }) {
  const sb = await createClient();
  const promos = await getPromos(sb);
  const q = (sp.q ?? '').replace(/[%,()]/g, ' ').trim();
  let query = sb.from('users').select('id,nom,prenom,email,telephone,status,ta:teacher_assignments!teacher_id(ended_at,promotion_id)').in('role', ['enseignant', 'ae']).order('nom').limit(500);
  if (q) query = query.or(`nom.ilike.%${q}%,prenom.ilike.%${q}%`);
  const { data } = await query;
  return (
    <>
      <PageHeader title="Enseignants" subtitle="Vue globale — tous ateliers et promotions" />
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Rechercher…" className="input max-w-xs" /><Pending className="btn-outline">Rechercher</Pending></form>
      <Table heads={['Nom', 'Promotion', 'Téléphone', 'Statut']} n={data?.length ?? 0}>
        {data?.map((u: any) => <tr key={u.id}><td className="td font-bold">{u.nom} {u.prenom}</td>
          <td className="td">{promos[u.ta?.find((a: any) => !a.ended_at)?.promotion_id]?.label ?? '—'}</td><td className="td">{u.telephone ?? '—'}</td><td className="td"><StatusBadge status={u.status} /></td></tr>)}
      </Table>
    </>
  );
}

