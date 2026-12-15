export const NIVEAU_LABEL: Record<string, string> = {
  seconde: 'Seconde',
  premiere: 'Première',
  terminale: 'Terminale',
};

/** 3000 -> "3 000 F" (FCFA, entiers) */
export function fcfa(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return new Intl.NumberFormat('fr-FR').format(n).replace(/[\u202f\u00a0]/g, ' ') + ' F';
}

export function dateFr(d: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Porto-Novo', ...opts,
  });
}

export function initials(prenom?: string, nom?: string): string {
  return `${(nom ?? '').charAt(0)}${(prenom ?? '').charAt(0)}`.toUpperCase() || '?';
}

type PromoRel = { niveau: string; workshop: { nom: string } | { nom: string }[] | null } | null;

/** "Terminale DWM" à partir d'une relation promotions(niveau, workshop(nom)) */
export function promotionLabel(p: PromoRel | PromoRel[] | undefined): string {
  const promo = Array.isArray(p) ? p[0] : p;
  if (!promo) return '—';
  const w = Array.isArray(promo.workshop) ? promo.workshop[0] : promo.workshop;
  return `${NIVEAU_LABEL[promo.niveau] ?? promo.niveau} ${w?.nom ?? ''}`.trim();
}

const LIEN_PREFIX: Record<string, string> = {
  enseignant: 'de',
  pere: 'du père de',
  mere: 'de la mère de',
  conjoint: 'du conjoint de',
  enfant: 'de l’enfant de',
  frere_soeur: 'du frère ou de la sœur de',
  autre: 'd’un proche de',
};
export const LIEN_LABEL: Record<string, string> = {
  enseignant: 'Enseignant lui-même', pere: 'Père', mere: 'Mère', conjoint: 'Conjoint(e)',
  enfant: 'Enfant', frere_soeur: 'Frère ou sœur', autre: 'Autre membre de la famille',
};

/** "Décès du père de KPADONOU Serge" */
export function eventTitle(e: { lien_familial: string; beneficiaire_nom: string; beneficiaire_prenom: string }): string {
  return `Décès ${LIEN_PREFIX[e.lien_familial] ?? 'de'} ${e.beneficiaire_nom} ${e.beneficiaire_prenom}`;
}
