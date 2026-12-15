/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from '@/lib/supabase/server';
import { PageHeader } from '../PageHeader';
import { StatusBadge } from '../StatusBadge';
import { Flash, Table, EventStatusForm, getPromos, one, totals, TotalsCards, type SP } from './common';
import { dateFr, eventTitle, fcfa, LIEN_LABEL, promotionLabel } from '@/lib/format';
import { statusLabel } from '@/lib/labels';
import { describeAudit, loadAuditContext } from '@/lib/auditText';
import { ROLE_LABEL, type Role } from '@/lib/roles';
import Link from 'next/link';
import { Pending } from '@/components/Pending';
import { createEvent, correctMin, correctAmount, setDeduction, assignAe, removeAe, moveTeacher, setRole, addWorkshop, toggleWorkshop, renameWorkshop } from '@/app/(app)/actions';

const Hidden = ({ o }: { o: Record<string, string> }) => <>{Object.entries(o).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</>;
const today = () => new Date().toISOString().slice(0, 10);

export async function AdminEvents({ sp, base = '/admin' }: { sp: SP; base?: string }) {
  const sb = await createClient();
  const { data } = await sb.from('funeral_events').select('*').order('created_at', { ascending: false });
  return (
    <>
      <PageHeader title="Événements" subtitle="Création et suivi du cycle de vie" />
      <Flash sp={sp} />
      <details className="card mb-5 p-5" open={!data?.length}>
        <summary className="cursor-pointer font-bold text-brand-900">+ Nouvel événement</summary>
        <form action={createEvent} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="nom">Nom du bénéficiaire</label><input id="nom" name="nom" required className="input" /></div>
          <div><label className="label" htmlFor="prenom">Prénom</label><input id="prenom" name="prenom" required className="input" /></div>
          <div><label className="label" htmlFor="nature">Nature de la situation</label><input id="nature" name="nature" defaultValue="Décès" required className="input" /></div>
          <div><label className="label" htmlFor="lien">Lien familial</label>
            <select id="lien" name="lien" required className="input">{Object.entries(LIEN_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="label" htmlFor="date_deces">Date du décès</label><input id="date_deces" name="date_deces" type="date" required className="input" /></div>
          <div><label className="label" htmlFor="date_lancement">Date de lancement</label><input id="date_lancement" name="date_lancement" type="date" defaultValue={today()} required className="input" /></div>
          <div><label className="label" htmlFor="date_limite">Date limite de cotisation</label><input id="date_limite" name="date_limite" type="date" required className="input" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="description">Description (facultative)</label><textarea id="description" name="description" rows={2} className="input" /></div>
          <div className="sm:col-span-2"><Pending className="btn-accent">Créer le brouillon</Pending></div>
        </form>
      </details>
      <Table heads={['Événement', 'Décès', 'Date limite', 'Statut', '']} n={data?.length ?? 0} empty="Aucun événement.">
        {data?.map((e: any) => (
          <tr key={e.id}><td className="td font-bold">{eventTitle(e)}</td><td className="td">{dateFr(e.date_deces)}</td><td className="td">{dateFr(e.date_limite)}</td>
            <td className="td"><StatusBadge status={e.statut} /></td>
            <td className="td text-right"><Link href={`${base}/evenements/${e.id}`} className="btn-outline btn-sm">Gérer</Link></td></tr>
        ))}
      </Table>
    </>
  );
}

export async function AdminEventDetail({ id, sp, base = '/admin' }: { id: string; sp: SP; base?: string }) {
  const sb = await createClient();
  const path = `${base}/evenements/${id}`;
  const { data: e } = await sb.from('funeral_events').select('*').eq('id', id).maybeSingle();
  if (!e) return <PageHeader title="Événement introuvable" />;
  const promos = await getPromos(sb);
  const [{ data: rules }, { data: ded }] = await Promise.all([
    sb.from('contribution_rules').select('promotion_id,montant_minimum,version').eq('event_id', id).order('version'),
    sb.from('deductions').select('id,teacher_id,contribution_id,montant,statut,promotion_id,teacher:users!teacher_id(nom,prenom)').eq('event_id', id).limit(1000),
  ]);
  const cur: Record<number, any> = {};
  (rules ?? []).forEach((r: any) => { cur[r.promotion_id] = r; });
  const list = (ded ?? []).sort((a: any, b: any) => (one(a.teacher)?.nom ?? '').localeCompare(one(b.teacher)?.nom ?? ''));

  return (
    <>
      <PageHeader title={eventTitle(e)} subtitle={`${e.nature} · ${LIEN_LABEL[e.lien_familial]} · limite ${dateFr(e.date_limite)}`}
        action={<div className="flex items-center gap-3"><StatusBadge status={e.statut} /><EventStatusForm event={e} path={path} /></div>} />
      <Flash sp={sp} />
      <TotalsCards t={totals(ded ?? [])} />
      <h2 className="mb-2 text-xl">Minimums par promotion</h2>
      <Table heads={['Promotion', 'Minimum publié', 'Version', 'Correction exceptionnelle']} n={Object.keys(promos).length}>
        {Object.entries(promos).map(([pid, p]) => {
          const r = cur[Number(pid)];
          return (
            <tr key={pid}><td className="td">{p.label}</td><td className="td">{r ? fcfa(r.montant_minimum) : <span className="text-ink-soft">Non publié</span>}</td>
              <td className="td">{r ? `v${r.version}` : '—'}</td>
              <td className="td">{r && (
                <details><summary className="btn-outline btn-sm cursor-pointer list-none">Corriger</summary>
                  <form action={correctMin} className="mt-2 flex flex-wrap gap-2">
                    <Hidden o={{ event_id: id, promotion_id: pid, path }} />
                    <input name="montant" type="number" min={1} required placeholder="Nouveau montant" className="input w-36" />
                    <input name="motif" required minLength={5} placeholder="Motif" className="input w-48" />
                    <Pending className="btn-primary btn-sm">Valider</Pending></form></details>)}</td></tr>
          );
        })}
      </Table>
      <h2 className="mb-2 mt-6 text-xl">Engagements et prélèvements</h2>
      <Table heads={['Enseignant', 'Promotion', 'Engagé', 'Statut', 'Corrections']} n={list.length} empty="Aucun engagement.">
        {list.map((d: any) => (
          <tr key={d.id}><td className="td">{one(d.teacher)?.nom} {one(d.teacher)?.prenom}</td><td className="td">{promos[d.promotion_id]?.label}</td>
            <td className="td">{fcfa(d.montant)}</td><td className="td"><StatusBadge status={d.statut} /></td>
            <td className="td"><details><summary className="btn-outline btn-sm cursor-pointer list-none">Corriger</summary>
              <div className="mt-2 w-72 space-y-3 rounded-xl border border-line bg-white p-3">
                <form action={correctAmount} className="space-y-2"><Hidden o={{ contribution_id: d.contribution_id, path }} />
                  <input name="montant" type="number" min={1} required defaultValue={d.montant} className="input" />
                  <input name="motif" required minLength={5} placeholder="Motif" className="input" />
                  <Pending className="btn-primary btn-sm w-full">Corriger le montant</Pending></form>
                <form action={setDeduction} className="space-y-2 border-t border-line pt-3"><Hidden o={{ id: d.id, path }} />
                  <select name="statut" className="input" defaultValue={d.statut}>
                    {['en_attente', 'preleve', 'non_preleve', 'annule', 'corrige'].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select>
                  <input name="motif" required minLength={5} placeholder="Motif" className="input" />
                  <Pending className="btn-outline btn-sm w-full">Changer le statut</Pending></form>
              </div></details></td></tr>
        ))}
      </Table>
      <Relances event={e} doneIds={list.map((d: any) => d.teacher_id)} />
    </>
  );
}

async function Relances({ event, doneIds }: { event: any; doneIds: string[] }) {
  if (event.statut !== 'cotisations_en_cours') return null;
  const sb = await createClient();
  const { data } = await sb.from('users').select('id,nom,prenom,whatsapp,telephone').in('role', ['enseignant', 'ae']).eq('status', 'actif').order('nom').limit(1000);
  const done = new Set(doneIds);
  const todo = (data ?? []).filter((u: any) => !done.has(u.id));
  const msg = `Bonjour, rappel : cotisation de solidarité — ${eventTitle(event)}. Date limite : ${dateFr(event.date_limite)}. Merci d’enregistrer votre engagement sur FUNÉRARIUM DAV-AMEN.`;
  const link = (n?: string | null) => {
    const d = (n ?? '').replace(/\D/g, '').replace(/^00/, '');
    return d ? `https://wa.me/${d.length <= 10 ? '229' + d : d}?text=${encodeURIComponent(msg)}` : null;
  };
  return (
    <>
      <h2 className="mb-1 mt-6 text-xl">Relances WhatsApp ({todo.length})</h2>
      <p className="hint mb-2">Envoi manuel : le lien ouvre WhatsApp avec le message prérempli. Numéro sans indicatif = +229.</p>
      <Table heads={['Enseignant sans engagement', 'Numéro', '']} n={todo.length} empty="Tout le monde s’est engagé.">
        {todo.map((u: any) => { const l = link(u.whatsapp || u.telephone); return (
          <tr key={u.id}><td className="td">{u.nom} {u.prenom}</td><td className="td">{u.whatsapp || u.telephone || '—'}</td>
            <td className="td text-right">{l ? <a href={l} target="_blank" rel="noreferrer" className="btn-outline btn-sm">Relancer</a> : <span className="text-xs text-ink-soft">Pas de numéro</span>}</td></tr>); })}
      </Table>
    </>
  );
}

export async function AdminAe({ sp }: { sp: SP }) {
  const sb = await createClient();
  const promos = await getPromos(sb);
  const [{ data: aes }, { data: users }] = await Promise.all([
    sb.from('ae_assignments').select('promotion_id,user_id,started_at,user:users!user_id(nom,prenom)').is('ended_at', null),
    sb.from('users').select('id,nom,prenom,role,ta:teacher_assignments!teacher_id(ended_at,promotion:promotions(niveau,workshop:workshops(nom)))')
      .eq('status', 'actif').in('role', ['enseignant', 'ae']).order('nom').limit(1000),
  ]);
  const byPromo: Record<number, any> = {};
  (aes ?? []).forEach((a: any) => { byPromo[a.promotion_id] = a; });
  const opts = (users ?? []).map((u: any) => ({ id: u.id, label: `${u.nom} ${u.prenom} — ${promotionLabel(u.ta?.find((a: any) => !a.ended_at)?.promotion)}` }));
  const PromoSelect = () => <select name="promotion_id" required className="input">{Object.entries(promos).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}</select>;
  const UserSelect = () => <select name="user_id" required className="input"><option value="">Choisir un enseignant…</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>;

  return (
    <>
      <PageHeader title="Affectation des AE" subtitle="Seule l’administration désigne, remplace ou retire les AE" />
      <Flash sp={sp} />
      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <form action={assignAe} className="card space-y-3 p-5"><h2 className="font-sans text-base font-bold">Attribuer ou remplacer un AE</h2>
          <UserSelect /><PromoSelect /><p className="hint">La promotion doit être celle de l’enseignant ; sinon corrigez d’abord son affectation (formulaire de droite).</p><Pending className="btn-primary">Affecter comme AE</Pending></form>
        <form action={moveTeacher} className="card space-y-3 p-5"><h2 className="font-sans text-base font-bold">Corriger l’affectation d’un enseignant</h2>
          <UserSelect /><PromoSelect /><input name="motif" placeholder="Motif (facultatif)" className="input" /><Pending className="btn-outline">Corriger l’affectation</Pending></form>
      </div>
      <Table heads={['Promotion', 'AE actuel', 'Depuis', '']} n={Object.keys(promos).length}>
        {Object.entries(promos).map(([pid, p]) => { const a = byPromo[Number(pid)]; return (
          <tr key={pid}><td className="td">{p.label}</td>
            <td className="td">{a ? `${one(a.user)?.nom} ${one(a.user)?.prenom}` : <span className="badge-wait">Sans AE</span>}</td>
            <td className="td">{a ? dateFr(a.started_at) : '—'}</td>
            <td className="td text-right">{a && <form action={removeAe}><input type="hidden" name="user_id" value={a.user_id} /><Pending className="btn-outline btn-sm">Retirer</Pending></form>}</td></tr>); })}
      </Table>
    </>
  );
}

export async function AdminWorkshops({ sp }: { sp: SP }) {
  const sb = await createClient();
  const { data } = await sb.from('workshops').select('id,nom,numero,actif,category_id').order('category_id').order('numero');
  return (
    <>
      <PageHeader title="Ateliers et promotions" subtitle="Chaque atelier ou filière comprend Seconde, Première et Terminale" />
      <Flash sp={sp} />
      <form action={addWorkshop} className="card mb-5 flex flex-wrap items-end gap-3 p-5">
        <div><label className="label" htmlFor="cat">Catégorie</label><select id="cat" name="category_id" className="input"><option value="1">Enseignement général</option><option value="2">Enseignement technique</option></select></div>
        <div><label className="label" htmlFor="wn">Nom</label><input id="wn" name="nom" required className="input" /></div>
        <Pending className="btn-primary">Ajouter</Pending>
      </form>
      <Table heads={['N°', 'Atelier / filière', 'Catégorie', 'État', '']} n={data?.length ?? 0}>
        {data?.map((w: any) => (
          <tr key={w.id}><td className="td">{w.numero}</td><td className="td font-bold">{w.nom}</td><td className="td">{w.category_id === 1 ? 'Général' : 'Technique'}</td>
            <td className="td">{w.actif ? <span className="badge-ok">Actif</span> : <span className="badge-neutral">Inactif</span>}</td>
            <td className="td"><div className="flex flex-wrap items-center justify-end gap-2"><form action={renameWorkshop} className="flex gap-2"><Hidden o={{ id: String(w.id) }} /><input name="nom" defaultValue={w.nom} required aria-label="Nom de l’atelier" className="input w-36" /><Pending className="btn-outline btn-sm">Renommer</Pending></form><form action={toggleWorkshop}><Hidden o={{ id: String(w.id), actif: String(!w.actif) }} /><Pending className="btn-outline btn-sm">{w.actif ? 'Désactiver' : 'Activer'}</Pending></form></div></td></tr>
        ))}
      </Table>
    </>
  );
}

export async function AdminRoles({ sp }: { sp: SP }) {
  const sb = await createClient();
  const { data } = await sb.from('users').select('id,nom,prenom,email,role,status').in('role', ['admin', 'direction', 'comptable']).order('role');
  return (
    <>
      <PageHeader title="Rôles sensibles" subtitle="Administrateur, direction et comptable ne se choisissent jamais à l’inscription" />
      <Flash sp={sp} />
      <form action={setRole} className="card mb-5 flex flex-wrap items-end gap-3 p-5">
        <div><label className="label" htmlFor="em">Email du compte inscrit</label><input id="em" name="email" type="email" required className="input w-64" /></div>
        <div><label className="label" htmlFor="rl">Rôle</label><select id="rl" name="role" className="input">
          {(['comptable', 'direction', 'admin', 'enseignant'] as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></div>
        <Pending className="btn-primary">Attribuer</Pending>
      </form>
      <Table heads={['Nom', 'Email', 'Rôle', 'Statut']} n={data?.length ?? 0}>
        {data?.map((u: any) => <tr key={u.id}><td className="td font-bold">{u.nom} {u.prenom}</td><td className="td">{u.email}</td>
          <td className="td">{ROLE_LABEL[u.role as Role]}</td><td className="td"><StatusBadge status={u.status} /></td></tr>)}
      </Table>
    </>
  );
}

export async function AdminAudit() {
  const sb = await createClient();
  const { data } = await sb.from('audit_logs').select('id,actor_id,action,entity,entity_id,details,created_at').order('created_at', { ascending: false }).limit(200);
  const ctx = await loadAuditContext(sb, data ?? []);
  return (
    <>
      <PageHeader title="Journal d’audit" subtitle="Les 200 dernières opérations — lecture seule" />
      <Table heads={['Date', 'Auteur', 'Opération']} n={data?.length ?? 0}>
        {data?.map((l: any) => { const { label, detail } = describeAudit(l, ctx); return (
          <tr key={l.id}><td className="td whitespace-nowrap">{dateFr(l.created_at, { hour: '2-digit', minute: '2-digit' })}</td>
            <td className="td">{ctx.users[l.actor_id] ?? '—'}</td>
            <td className="td"><b>{label}</b>{detail && <span className="text-ink-soft"> ({detail})</span>}</td></tr>); })}
      </Table>
    </>
  );
}

export function AdminParams() {
  const rows = [
    ['Déconnexion automatique', `Après ${process.env.NEXT_PUBLIC_IDLE_MINUTES ?? 20} minutes sans activité`],
    ['Paiement en ligne', 'Aucun : la plateforme enregistre uniquement les engagements'],
    ['Montants minimums', 'Publiés par chaque AE, puis verrouillés'],
    ['Prélèvements', 'Confirmés par le comptable, après la retenue effective sur le salaire'],
    ['Historique', 'Toutes les opérations importantes sont conservées dans le journal d’audit'],
  ];
  return (
    <>
      <PageHeader title="Paramètres" subtitle="Règles de fonctionnement de la plateforme" />
      <div className="card divide-y divide-line">
        {rows.map(([k, v]) => <p key={k} className="flex flex-wrap justify-between gap-2 p-4 text-sm"><span className="text-ink-soft">{k}</span><b>{v}</b></p>)}
      </div>
    </>
  );
}
