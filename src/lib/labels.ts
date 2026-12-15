// Libellés lisibles (aucun terme technique à l'écran)
export const STATUS_LABEL: Record<string, string> = {
  en_attente: 'En attente', preleve: 'Prélevé', non_preleve: 'Non prélevé', annule: 'Annulé', corrige: 'Corrigé',
  brouillon: 'Brouillon', cotisations_en_cours: 'Cotisations en cours', engagements_clotures: 'Engagements clôturés',
  prelevements_en_cours: 'Prélèvements en cours', prelevements_termines: 'Prélèvements terminés', archive: 'Archivé',
  actif: 'Actif', suspendu: 'Suspendu', desactive: 'Désactivé',
};
export const statusLabel = (s?: string | null) => (s ? STATUS_LABEL[s] ?? s : '—');

export const DOC_TYPE_LABEL: Record<string, string> = {
  global: 'Rapport global', engagements: 'État des engagements', prelevements: 'État des prélèvements', bilan: 'Bilan final',
};
export const DOC_SCOPE_LABEL: Record<string, string> = {
  etablissement: 'Tout l’établissement', atelier: 'Un atelier', promotion: 'Une promotion',
};
