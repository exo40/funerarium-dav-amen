export type Role = 'admin' | 'direction' | 'comptable' | 'ae' | 'enseignant';
export type AccountStatus = 'en_attente' | 'actif' | 'suspendu' | 'desactive';

export const ROLES: Role[] = ['admin', 'direction', 'comptable', 'ae', 'enseignant'];
export const isRole = (v: string): v is Role => (ROLES as string[]).includes(v);

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrateur',
  direction: 'Direction',
  comptable: 'Comptable',
  ae: 'AE',
  enseignant: 'Enseignant',
};

export const ROLE_HOME: Record<Role, string> = {
  admin: '/admin',
  direction: '/direction',
  comptable: '/comptable',
  ae: '/ae',
  enseignant: '/enseignant',
};

export type IconName =
  | 'home' | 'calendar' | 'cash' | 'bell' | 'user' | 'users' | 'shield'
  | 'layers' | 'lock' | 'clock' | 'settings' | 'calculator' | 'file' | 'archive' | 'eye';

export type NavItem = { href: string; label: string; icon: IconName };

// Navigation par rôle, d'après les maquettes (§11)
export const NAV: Record<Role, NavItem[]> = {
  enseignant: [
    { href: '/enseignant', label: 'Tableau de bord', icon: 'home' },
    { href: '/enseignant/evenements', label: 'Événements', icon: 'calendar' },
    { href: '/enseignant/cotisations', label: 'Mes cotisations', icon: 'cash' },
    { href: '/enseignant/notifications', label: 'Notifications', icon: 'bell' },
    { href: '/enseignant/profil', label: 'Mon profil', icon: 'user' },
  ],
  ae: [
    { href: '/ae', label: 'Tableau de bord', icon: 'home' },
    { href: '/ae/evenements', label: 'Événements', icon: 'calendar' },
    { href: '/ae/cotisations', label: 'Cotisations', icon: 'cash' },
    { href: '/ae/promotion', label: 'Ma promotion', icon: 'users' },
    { href: '/ae/profil', label: 'Mon profil', icon: 'user' },
  ],
  admin: [
    { href: '/admin', label: 'Tableau de bord', icon: 'home' },
    { href: '/admin/comptes', label: 'Enseignants', icon: 'users' },
    { href: '/admin/evenements', label: 'Événements', icon: 'calendar' },
    { href: '/admin/affectation-ae', label: 'Affectation des AE', icon: 'shield' },
    { href: '/admin/ateliers', label: 'Ateliers et promotions', icon: 'layers' },
    { href: '/admin/roles', label: 'Rôles sensibles', icon: 'lock' },
    { href: '/admin/audit', label: "Journal d'audit", icon: 'clock' },
    { href: '/admin/parametres', label: 'Paramètres', icon: 'settings' },
  ],
  comptable: [
    { href: '/comptable', label: 'Tableau de bord', icon: 'home' },
    { href: '/comptable/comptabilite', label: 'Comptabilité', icon: 'calculator' },
    { href: '/comptable/documents', label: 'Documents', icon: 'file' },
    { href: '/comptable/historique', label: 'Historique', icon: 'archive' },
    { href: '/comptable/enseignants', label: 'Enseignants', icon: 'users' },
  ],
  direction: [
    { href: '/direction', label: 'Supervision', icon: 'eye' },
    { href: '/direction/evenements', label: 'Événements', icon: 'calendar' },
    { href: '/direction/archives', label: 'Archives', icon: 'archive' },
  ],
};
