/* eslint-disable @typescript-eslint/no-explicit-any */
import { fcfa, promotionLabel, eventTitle } from './format';
import { statusLabel } from './labels';
import { ROLE_LABEL, type Role } from './roles';

export type AuditCtx = { users: Record<string, string>; events: Record<string, string>; promos: Record<number, string> };

const LABEL: Record<string, string> = {
  connexion: 'Connexion', deconnexion: 'Déconnexion', expiration_session: 'Session expirée',
  statut_compte_modifie: 'Statut du compte modifié', ae_attribue: 'AE attribué', ae_retire: 'Rôle AE retiré',
  role_modifie: 'Rôle modifié', affectation_modifiee: 'Affectation modifiée', evenement_statut: 'Statut de l’événement modifié',
  minimum_publie: 'Montant minimum publié', minimum_corrige: 'Montant minimum corrigé',
  engagement_enregistre: 'Engagement enregistré', engagement_corrige: 'Engagement corrigé',
  prelevement_preleve: 'Prélèvement confirmé', prelevement_non_preleve: 'Marqué non prélevé', prelevement_annule: 'Prélèvement annulé',
  prelevement_corrige: 'Prélèvement corrigé', prelevement_en_attente: 'Prélèvement remis en attente',
};
export const auditLabel = (a: string) => LABEL[a] ?? a.replaceAll('_', ' ');

/** Rassemble les noms nécessaires pour écrire « Action (détails) » en clair. */
export async function loadAuditContext(sb: any, logs: any[]): Promise<AuditCtx> {
  const uids = new Set<string>(), eids = new Set<string>();
  logs.forEach((l) => {
    const d = l.details ?? {};
    if (l.actor_id) uids.add(l.actor_id);
    if (l.entity === 'user' && l.entity_id) uids.add(l.entity_id);
    if (d.teacher_id) uids.add(d.teacher_id);
    if (d.remplace) uids.add(d.remplace);
    if (d.event_id) eids.add(d.event_id);
    if (l.entity === 'funeral_event' && l.entity_id) eids.add(l.entity_id);
  });
  const [u, e, p] = await Promise.all([
    uids.size ? sb.from('users').select('id,nom,prenom').in('id', [...uids]) : { data: [] },
    eids.size ? sb.from('funeral_events').select('id,lien_familial,beneficiaire_nom,beneficiaire_prenom').in('id', [...eids]) : { data: [] },
    sb.from('promotions').select('id,niveau,workshop:workshops(nom)'),
  ]);
  const ctx: AuditCtx = { users: {}, events: {}, promos: {} };
  (u.data ?? []).forEach((x: any) => { ctx.users[x.id] = `${x.nom} ${x.prenom}`; });
  (e.data ?? []).forEach((x: any) => { ctx.events[x.id] = eventTitle(x); });
  (p.data ?? []).forEach((x: any) => { ctx.promos[x.id] = promotionLabel(x); });
  return ctx;
}

/** « Prélèvement confirmé » + « (NOM Prénom : 3 000 F · Décès du père de …) » */
export function describeAudit(l: any, c: AuditCtx): { label: string; detail: string } {
  const d = l.details ?? {};
  const who = l.entity === 'user' ? c.users[l.entity_id ?? ''] : undefined;
  const ev = (id?: string) => (id ? c.events[id] : undefined);
  const promo = (id?: number) => (id != null ? c.promos[id] : undefined);
  const motif = d.motif ? `motif : ${d.motif}` : undefined;
  const join = (...p: (string | undefined | false)[]) => p.filter(Boolean).join(' · ');
  const arrow = (a?: string, b?: string) => (a && b ? `${a} → ${b}` : a ?? b);
  let detail = '';
  switch (l.action) {
    case 'statut_compte_modifie': detail = join(arrow(who, statusLabel(d.statut)), motif); break;
    case 'ae_attribue': detail = join(arrow(who, promo(d.promotion_id)), d.remplace && `remplace ${c.users[d.remplace] ?? 'l’AE précédent'}`); break;
    case 'ae_retire': detail = join(who); break;
    case 'role_modifie': detail = join(arrow(who, ROLE_LABEL[d.role as Role] ?? d.role)); break;
    case 'affectation_modifiee': detail = join(arrow(who, promo(d.promotion_id)), motif); break;
    case 'evenement_statut': detail = join(ev(l.entity_id), arrow(statusLabel(d.de), statusLabel(d.vers))); break;
    case 'minimum_publie': case 'minimum_corrige': detail = join(promo(d.promotion_id), d.montant != null && fcfa(d.montant), ev(d.event_id), motif); break;
    case 'engagement_enregistre': detail = join(d.montant != null && fcfa(d.montant), ev(d.event_id)); break;
    case 'engagement_corrige': detail = join(arrow(fcfa(d.ancien), fcfa(d.nouveau)), motif); break;
    default:
      if (l.action.startsWith('prelevement_')) {
        detail = join(c.users[d.teacher_id], d.montant != null && fcfa(d.montant), ev(d.event_id), motif);
      }
  }
  return { label: auditLabel(l.action), detail };
}
