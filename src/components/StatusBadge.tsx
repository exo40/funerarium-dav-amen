const MAP: Record<string, { label: string; cls: string }> = {
  // Prélèvements
  en_attente: { label: 'En attente', cls: 'badge-wait' },
  preleve: { label: 'Prélevé', cls: 'badge-ok' },
  non_preleve: { label: 'Non prélevé', cls: 'badge-ko' },
  annule: { label: 'Annulé', cls: 'badge-neutral' },
  corrige: { label: 'Corrigé', cls: 'badge-info' },
  // Événements
  brouillon: { label: 'Brouillon', cls: 'badge-neutral' },
  cotisations_en_cours: { label: 'Cotisations en cours', cls: 'badge-info' },
  engagements_clotures: { label: 'Engagements clôturés', cls: 'badge-neutral' },
  prelevements_en_cours: { label: 'Prélèvements en cours', cls: 'badge-wait' },
  prelevements_termines: { label: 'Prélèvements terminés', cls: 'badge-ok' },
  archive: { label: 'Archivé', cls: 'badge-neutral' },
  // Comptes
  actif: { label: 'Actif', cls: 'badge-ok' },
  suspendu: { label: 'Suspendu', cls: 'badge-ko' },
  desactive: { label: 'Désactivé', cls: 'badge-neutral' },
};

export function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] ?? { label: status, cls: 'badge-neutral' };
  return <span className={s.cls}>{s.label}</span>;
}
