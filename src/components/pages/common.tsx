/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from 'next/link';
import { Pending } from '@/components/Pending';
import { createClient } from '@/lib/supabase/server';
import { PageHeader } from '../PageHeader';
import { StatusBadge } from '../StatusBadge';
import { StatCard } from '../StatCard';
import { dateFr, eventTitle, fcfa, LIEN_LABEL, promotionLabel } from '@/lib/format';
import { commit, publishMin, eventStatus, markRead, updateProfile } from '@/app/(app)/actions';
import type { CurrentUser } from '@/lib/session';
import { readFlash } from '@/lib/flash';
import { DOC_TYPE_LABEL, DOC_SCOPE_LABEL } from '@/lib/labels';
import { describeAudit, loadAuditContext } from '@/lib/auditText';

export type SP = Record<string, string | undefined>;
export type SB = Awaited<ReturnType<typeof createClient>>;
export const one = (r: any) => (Array.isArray(r) ? r[0] ?? null : r);

export async function Flash(_props: { sp?: SP }) {
  const f = await readFlash();
  if (!f) return null;
  return f.kind === 'erreur'
    ? <p role="alert" className="notice-error mb-4">{f.message}</p>
    : <p role="status" className="notice-ok mb-4">{f.message}</p>;
}

export function Table({ heads, n, children, empty = 'Aucune donnée.' }: { heads: string[]; n: number; children: React.ReactNode; empty?: string }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[600px]">
        <thead className="bg-gray-50"><tr>{heads.map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">
          {n ? children : <tr><td colSpan={heads.length} className="td text-center text-ink-soft">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export async function getPromos(sb: SB) {
  const { data } = await sb.from('promotions').select('id,niveau,workshop_id,workshop:workshops(nom)').order('workshop_id');
  const m: Record<number, { label: string; workshop_id: number; niveau: string; atelier: string }> = {};
  (data ?? []).forEach((p: any) => { m[p.id] = { label: promotionLabel(p), workshop_id: p.workshop_id, niveau: p.niveau, atelier: one(p.workshop)?.nom ?? '—' }; });
  return m;
}

export function totals(rows: any[]) {
  const engaged = rows.filter((r) => r.statut !== 'annule').reduce((a, r) => a + r.montant, 0);
  const preleve = rows.filter((r) => ['preleve', 'corrige'].includes(r.statut)).reduce((a, r) => a + r.montant, 0);
  return { n: rows.length, engaged, preleve, reste: engaged - preleve };
}
export const TotalsCards = ({ t }: { t: ReturnType<typeof totals> }) => (
  <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    <StatCard label="Engagements" value={t.n} />
    <StatCard label="Total engagé" value={fcfa(t.engaged)} />
    <StatCard label="Total prélevé" value={fcfa(t.preleve)} />
    <StatCard label="Reste à prélever" value={fcfa(t.reste)} />
  </div>
);

const NEXT: Record<string, [string, string]> = {
  brouillon: ['cotisations_en_cours', 'Lancer les cotisations'],
  cotisations_en_cours: ['engagements_clotures', 'Clôturer les engagements'],
  engagements_clotures: ['prelevements_en_cours', 'Ouvrir les prélèvements'],
  prelevements_en_cours: ['prelevements_termines', 'Terminer les prélèvements'],
  prelevements_termines: ['archive', 'Archiver'],
};
export function EventStatusForm({ event, path, only }: { event: any; path: string; only?: string[] }) {
  const nx = NEXT[event.statut];
  if (!nx || (only && !only.includes(nx[0]))) return null;
  return (
    <form action={eventStatus}>
      <input type="hidden" name="event_id" value={event.id} />
      <input type="hidden" name="statut" value={nx[0]} />
      <input type="hidden" name="path" value={path} />
      <Pending className="btn-accent">{nx[1]}</Pending>
    </form>
  );
}

export const pdfLink = (event: string, type: string, scope = 'etablissement') =>
  `/api/pdf?event=${event}&type=${type}&scope=${scope}`;

export async function EventsList({ base, sp }: { base: string; sp: SP }) {
  const sb = await createClient();
  const { data } = await sb.from('funeral_events').select('*').order('created_at', { ascending: false });
  return (
    <>
      <PageHeader title="Événements" subtitle="Situations de deuil et cotisations" />
      <Flash sp={sp} />
      <Table heads={['Événement', 'Décès', 'Date limite', 'Statut', '']} n={data?.length ?? 0} empty="Aucun événement.">
        {data?.map((e: any) => (
          <tr key={e.id}>
            <td className="td font-bold">{eventTitle(e)}</td>
            <td className="td">{dateFr(e.date_deces)}</td>
            <td className="td">{dateFr(e.date_limite)}</td>
            <td className="td"><StatusBadge status={e.statut} /></td>
            <td className="td text-right"><Link href={`${base}/evenements/${e.id}`} className="btn-outline btn-sm">Ouvrir</Link></td>
          </tr>
        ))}
      </Table>
    </>
  );
}

// Enseignant et AE : détail, minimum, engagement
export async function EventDetail({ user, id, sp }: { user: CurrentUser; id: string; sp: SP }) {
  const sb = await createClient();
  const base = `/${user.role}`;
  const { data: e } = await sb.from('funeral_events').select('*').eq('id', id).maybeSingle();
  if (!e) return <PageHeader title="Événement introuvable" />;
  const [{ data: rule }, { data: mine }] = await Promise.all([user.promotionId
    ? sb.from('contribution_rules').select('montant_minimum,version,published_at').eq('event_id', id)
        .eq('promotion_id', user.promotionId).order('version', { ascending: false }).limit(1).maybeSingle()
    : Promise.resolve({ data: null as any }),
    sb.from('contributions').select('montant,created_at').eq('event_id', id).eq('teacher_id', user.id).maybeSingle(),
  ]);
  const open = e.statut === 'cotisations_en_cours';

  return (
    <>
      <PageHeader title={eventTitle(e)} subtitle={`${e.nature} · ${LIEN_LABEL[e.lien_familial]}`} />
      <Flash sp={sp} />
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card space-y-2 p-6 text-sm">
          <StatusBadge status={e.statut} />
          <p className="flex justify-between pt-2"><span className="text-ink-soft">Date du décès</span><b>{dateFr(e.date_deces)}</b></p>
          <p className="flex justify-between"><span className="text-ink-soft">Date limite</span><b>{dateFr(e.date_limite)}</b></p>
          <p className="flex justify-between"><span className="text-ink-soft">Minimum de ma promotion ({user.promotion})</span>
            <b>{rule ? fcfa(rule.montant_minimum) : 'Pas encore publié'}</b></p>
          {e.description && <p className="border-t border-line pt-3 text-ink-soft">{e.description}</p>}
        </section>

        <section className="card p-6">
          {user.role === 'ae' && open && !rule && (
            <form action={publishMin} className="mb-5 space-y-3 border-b border-line pb-5">
              <h2 className="font-sans text-base font-bold">Définir le minimum de ma promotion</h2>
              <input type="hidden" name="event_id" value={id} />
              <input name="montant" type="number" min={1} step={1} required className="input" placeholder="Montant en FCFA" />
              <p className="notice">Après publication, le montant est verrouillé et ne peut plus être modifié.</p>
              <Pending className="btn-accent w-full">Publier le montant</Pending>
            </form>
          )}
          <h2 className="font-sans text-base font-bold">Mon engagement</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 rounded-xl bg-brand-50 p-3 text-xs">
            <dt className="text-ink-soft">Enseignant</dt><dd>{user.nom} {user.prenom}</dd>
            <dt className="text-ink-soft">Email</dt><dd>{user.email}</dd>
            <dt className="text-ink-soft">Téléphone</dt><dd>{user.telephone ?? '—'}</dd>
            <dt className="text-ink-soft">Atelier / promotion</dt><dd>{user.promotion}</dd>
            <dt className="text-ink-soft">Bénéficiaire</dt><dd>{e.beneficiaire_nom} {e.beneficiaire_prenom}</dd>
          </dl>
          {mine ? (
            <p className="notice-ok mt-3">Engagement enregistré : <b>{fcfa(mine.montant)}</b> le {dateFr(mine.created_at)}. Le montant est verrouillé.</p>
          ) : open && rule ? (
            <form action={commit} className="mt-3 space-y-3">
              <input type="hidden" name="event_id" value={id} /><input type="hidden" name="base" value={base} />
              <div><label className="label" htmlFor="montant">Montant que j’accepte de voir prélevé (FCFA)</label>
                <input id="montant" name="montant" type="number" required min={rule.montant_minimum} step={1} defaultValue={rule.montant_minimum} className="input" />
                <p className="hint">Minimum : {fcfa(rule.montant_minimum)}. Vous pouvez donner davantage, jamais moins.</p></div>
              <p className="notice">Aucun paiement en ligne : le montant sera retenu sur votre salaire selon la procédure de l’établissement.</p>
              <Pending className="btn-accent w-full">Valider mon engagement</Pending>
            </form>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">{open ? 'En attente de la publication du minimum par l’AE.' : 'Les engagements ne sont pas ouverts.'}</p>
          )}
        </section>
      </div>
    </>
  );
}

export async function MyContributions({ user }: { user: CurrentUser }) {
  const sb = await createClient();
  const { data } = await sb.from('contributions')
    .select('id,montant,created_at,event:funeral_events(lien_familial,beneficiaire_nom,beneficiaire_prenom), deduction:deductions(statut)')
    .eq('teacher_id', user.id).order('created_at', { ascending: false });
  return (
    <>
      <PageHeader title="Mes cotisations" subtitle="Historique de mes engagements" />
      <Table heads={['Événement', 'Engagé', 'Date', 'Prélèvement']} n={data?.length ?? 0} empty="Aucun engagement.">
        {data?.map((c: any) => (
          <tr key={c.id}><td className="td font-bold">{eventTitle(one(c.event))}</td><td className="td">{fcfa(c.montant)}</td>
            <td className="td">{dateFr(c.created_at)}</td><td className="td"><StatusBadge status={one(c.deduction)?.statut ?? 'en_attente'} /></td></tr>
        ))}
      </Table>
    </>
  );
}

export async function Notifications({ user, sp }: { user: CurrentUser; sp: SP }) {
  const sb = await createClient();
  const { data } = await sb.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
  return (
    <>
      <PageHeader title="Notifications" action={
        <form action={markRead}><input type="hidden" name="path" value={`/${user.role}/notifications`} /><Pending className="btn-outline">Tout marquer comme lu</Pending></form>} />
      <Flash sp={sp} />
      <div className="card divide-y divide-line">
        {data?.length ? data.map((n: any) => (
          <div key={n.id} className="flex gap-3 p-4">
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.lu ? 'bg-gray-300' : 'bg-gold'}`} />
            <div><p className="text-sm font-bold">{n.titre}</p><p className="text-sm text-ink-soft">{n.corps}</p>
              <p className="mt-1 text-xs text-ink-soft">{dateFr(n.created_at)}</p></div>
          </div>
        )) : <p className="p-6 text-center text-sm text-ink-soft">Aucune notification.</p>}
      </div>
    </>
  );
}

export function Profile({ user, sp }: { user: CurrentUser; sp: SP }) {
  return (
    <>
      <PageHeader title="Mon profil" subtitle={`${user.email} · ${user.promotion}`} />
      <Flash sp={sp} />
      <form action={updateProfile} className="card max-w-xl space-y-4 p-6">
        <input type="hidden" name="path" value={`/${user.role}/profil`} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="nom">Nom</label><input id="nom" name="nom" defaultValue={user.nom} required className="input" /></div>
          <div><label className="label" htmlFor="prenom">Prénom</label><input id="prenom" name="prenom" defaultValue={user.prenom} required className="input" /></div>
          <div><label className="label" htmlFor="telephone">Téléphone</label><input id="telephone" name="telephone" defaultValue={user.telephone ?? ''} className="input" /></div>
          <div><label className="label" htmlFor="whatsapp">WhatsApp</label><input id="whatsapp" name="whatsapp" defaultValue={user.whatsapp ?? ''} className="input" /></div>
        </div>
        <p className="hint">L’email, l’atelier et la promotion sont modifiables uniquement par l’administration.</p>
        <Pending className="btn-primary">Enregistrer</Pending>
      </form>
    </>
  );
}

// Dossier d'archive d'un événement (direction, comptable)
export async function Dossier({ id, showLog = true }: { id: string; showLog?: boolean }) {
  const sb = await createClient();
  const { data: e } = await sb.from('funeral_events').select('*').eq('id', id).maybeSingle();
  if (!e) return <PageHeader title="Dossier introuvable" />;
  const promos = await getPromos(sb);
  const [{ data: rules }, { data: ded }, { data: docs }, { data: logs }] = await Promise.all([
    sb.from('contribution_rules').select('promotion_id,montant_minimum,version,published_at').eq('event_id', id).order('promotion_id').order('version'),
    sb.from('deductions').select('id,montant,statut,promotion_id,confirmed_at,teacher:users!teacher_id(nom,prenom)').eq('event_id', id),
    sb.from('documents').select('id,type,portee,generated_at,storage_path').eq('event_id', id).order('generated_at', { ascending: false }),
    sb.from('audit_logs').select('id,actor_id,action,entity,entity_id,details,created_at').or(`details->>event_id.eq.${id},and(entity.eq.funeral_event,entity_id.eq.${id})`).order('created_at', { ascending: false }).limit(100),
  ]);
  const ctx = await loadAuditContext(sb, logs ?? []);
  return (
    <>
      <PageHeader title={eventTitle(e)} subtitle={`${e.nature} · décès le ${dateFr(e.date_deces)}`} action={<StatusBadge status={e.statut} />} />
      <TotalsCards t={totals(ded ?? [])} />
      <div className="mb-5 flex flex-wrap gap-2">
        {[['global', 'Rapport global'], ['engagements', 'État des engagements'], ['prelevements', 'État des prélèvements'], ['bilan', 'Bilan final']].map(([t, l]) =>
          <a key={t} href={pdfLink(id, t)} target="_blank" className="btn-outline btn-sm">{l} (PDF)</a>)}
      </div>
      <h2 className="mb-2 text-xl">Montants minimums par promotion</h2>
      <Table heads={['Promotion', 'Minimum', 'Version', 'Publié le']} n={rules?.length ?? 0}>
        {rules?.map((r: any) => <tr key={`${r.promotion_id}-${r.version}`}><td className="td">{promos[r.promotion_id]?.label}</td>
          <td className="td">{fcfa(r.montant_minimum)}</td><td className="td">v{r.version}</td><td className="td">{dateFr(r.published_at)}</td></tr>)}
      </Table>
      <h2 className="mb-2 mt-6 text-xl">Participants et prélèvements</h2>
      <Table heads={['Enseignant', 'Promotion', 'Engagé', 'Statut', 'Prélevé le']} n={ded?.length ?? 0}>
        {ded?.map((d: any) => <tr key={d.id}><td className="td">{one(d.teacher)?.nom} {one(d.teacher)?.prenom}</td><td className="td">{promos[d.promotion_id]?.label}</td>
          <td className="td">{fcfa(d.montant)}</td><td className="td"><StatusBadge status={d.statut} /></td><td className="td">{dateFr(d.confirmed_at)}</td></tr>)}
      </Table>
      <h2 className="mb-2 mt-6 text-xl">Documents générés</h2>
      <Table heads={['Type', 'Portée', 'Généré le', 'PDF archivé']} n={docs?.length ?? 0}>
        {docs?.map((d: any) => <tr key={d.id}><td className="td">{DOC_TYPE_LABEL[d.type] ?? d.type}</td><td className="td">{DOC_SCOPE_LABEL[d.portee] ?? d.portee}</td><td className="td">{dateFr(d.generated_at)}</td><td className="td">{d.storage_path ? <a href={`/api/pdf/file?id=${d.id}`} target="_blank" className="btn-outline btn-sm">Ouvrir</a> : '—'}</td></tr>)}
      </Table>
      {showLog && (
        <>
      <h2 className="mb-2 mt-6 text-xl">Journal des opérations</h2>
      <Table heads={['Opération', 'Date']} n={logs?.length ?? 0}>
        {logs?.map((l: any) => { const { label, detail } = describeAudit(l, ctx); return <tr key={l.id}><td className="td"><b>{label}</b>{detail && <span className="text-ink-soft"> ({detail})</span>}</td><td className="td">{dateFr(l.created_at)}</td></tr>; })}
      </Table>
        </>
      )}
    </>
  );
}

export async function EventHistory({ base, title, statuts }: { base: string; title: string; statuts: string[] }) {
  const sb = await createClient();
  const { data } = await sb.from('funeral_events').select('*').in('statut', statuts).order('created_at', { ascending: false });
  return (
    <>
      <PageHeader title={title} />
      <Table heads={['Événement', 'Décès', 'Statut', '']} n={data?.length ?? 0} empty="Aucun dossier.">
        {data?.map((e: any) => <tr key={e.id}><td className="td font-bold">{eventTitle(e)}</td><td className="td">{dateFr(e.date_deces)}</td>
          <td className="td"><StatusBadge status={e.statut} /></td>
          <td className="td text-right"><Link href={`${base}/${e.id}`} className="btn-outline btn-sm">Ouvrir le dossier</Link></td></tr>)}
      </Table>
    </>
  );
}
