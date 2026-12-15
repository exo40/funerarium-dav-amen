import Link from 'next/link';
import { Pending } from '@/components/Pending';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { PageHeader } from '@/components/PageHeader';
import { Flash } from '@/components/pages/common';
import { StatusBadge } from '@/components/StatusBadge';
import { dateFr, promotionLabel } from '@/lib/format';
import { ROLE_LABEL, ROLE_HOME, type Role } from '@/lib/roles';
import { setAccountStatus } from './actions';

export const metadata = { title: 'Enseignants' };

const TABS = [
  { key: 'en_attente', label: 'À vérifier' },
  { key: 'actif', label: 'Actifs' },
  { key: 'suspendu', label: 'Suspendus' },
  { key: 'tous', label: 'Tous' },
];

export default async function ComptesPage({ searchParams }: { searchParams: Promise<{ statut?: string; q?: string; erreur?: string }> }) {
  const user = await requireUser();
  if (user.role !== 'admin') redirect(ROLE_HOME[user.role]);

  const sp = await searchParams;
  const statut = TABS.some((t) => t.key === sp.statut) ? sp.statut! : 'en_attente';
  const q = (sp.q ?? '').replace(/[%,()]/g, ' ').trim();

  const supabase = await createClient();
  let query = supabase
    .from('users')
    .select('id,nom,prenom,email,telephone,whatsapp,role,status,status_reason,created_at, ta:teacher_assignments!teacher_id(started_at, ended_at, promotion:promotions(niveau, workshop:workshops(nom)))')
    .order('created_at', { ascending: false })
    .limit(500);
  if (statut !== 'tous') query = query.eq('status', statut);
  if (q) query = query.or(`nom.ilike.%${q}%,prenom.ilike.%${q}%,email.ilike.%${q}%`);
  const { data: rows } = await query;

  return (
    <>
      <PageHeader title="Enseignants" subtitle="Vérification des inscriptions et gestion des comptes" />

      <Flash />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-2" aria-label="Filtrer par statut">
          {TABS.map((t) => (
            <Link key={t.key} href={`/admin/comptes?statut=${t.key}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
                  className={`rounded-full border px-4 py-1.5 text-sm font-medium ${
                    statut === t.key ? 'border-brand-900 bg-brand-900 text-white' : 'border-line bg-white hover:bg-brand-50'}`}>
              {t.label}
            </Link>
          ))}
        </nav>
        <form className="flex gap-2">
          <input type="hidden" name="statut" value={statut} />
          <input name="q" defaultValue={q} placeholder="Rechercher (nom, email)…" className="input w-56" />
          <Pending className="btn-outline">Rechercher</Pending>
        </form>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead className="bg-gray-50"><tr>
            <th className="th">Enseignant</th><th className="th">Contact</th><th className="th">Promotion</th>
            <th className="th">Statut</th><th className="th">Actions</th>
          </tr></thead>
          <tbody className="divide-y divide-line">
            {rows?.length ? rows.map((u) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const active = ((u as any).ta as any[] | null)?.find((a) => a.ended_at === null);
              const self = u.id === user.id;
              return (
                <tr key={u.id}>
                  <td className="td">
                    <p className="font-bold">{u.nom} {u.prenom}</p>
                    <p className="text-xs text-ink-soft">{ROLE_LABEL[u.role as Role]} · inscrit le {dateFr(u.created_at)}</p>
                  </td>
                  <td className="td text-xs">{u.email}<br />{u.telephone ?? '—'}{u.whatsapp && u.whatsapp !== u.telephone ? ` · WA ${u.whatsapp}` : ''}</td>
                  <td className="td">{promotionLabel(active?.promotion)}
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {((u as any).ta?.length ?? 0) > 1 && (
                      <details className="mt-1 text-xs text-ink-soft"><summary className="cursor-pointer">Historique</summary>
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {(u as any).ta.map((a: any, i: number) => (
                          <p key={i}>{promotionLabel(a.promotion)} · {dateFr(a.started_at)}{a.ended_at ? ` → ${dateFr(a.ended_at)}` : ' (actuelle)'}</p>))}
                      </details>)}</td>
                  <td className="td">
                    <StatusBadge status={u.status} />
                    {u.status_reason && <p className="mt-1 text-xs text-ink-soft">{u.status_reason}</p>}
                  </td>
                  <td className="td">
                    {self ? <span className="text-xs text-ink-soft">Votre compte</span> : (
                      <div className="flex flex-wrap items-center gap-2">
                        {u.status !== 'actif' && (
                          <form action={setAccountStatus}>
                            <input type="hidden" name="user_id" value={u.id} />
                            <input type="hidden" name="status" value="actif" />
                            <Pending className="btn-primary btn-sm">Activer</Pending>
                          </form>
                        )}
                        {u.status === 'actif' && (
                          <details className="relative">
                            <summary className="btn-outline btn-sm cursor-pointer list-none">Suspendre</summary>
                            <form action={setAccountStatus} className="mt-2 w-64 space-y-2 rounded-xl border border-line bg-white p-3">
                              <input type="hidden" name="user_id" value={u.id} />
                              <input type="hidden" name="status" value="suspendu" />
                              <label className="label" htmlFor={`m-${u.id}`}>Motif (obligatoire)</label>
                              <input id={`m-${u.id}`} name="motif" required className="input" />
                              <Pending className="btn-primary btn-sm w-full">Confirmer la suspension</Pending>
                            </form>
                          </details>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            }) : (
              <tr><td className="td text-center text-ink-soft" colSpan={5}>Aucun compte dans cette liste.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
