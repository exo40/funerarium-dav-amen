import Link from 'next/link';
import { Logo } from './Logo';

const STEPS = [
  ['Vous créez votre compte', 'Indiquez votre atelier ou filière et votre promotion. L’administration vérifie vos informations, puis active votre compte.'],
  ['Un événement est ouvert', 'En cas de décès, l’administration ouvre un dossier et lance les cotisations. Vous en êtes informé.'],
  ['Votre AE publie le minimum', 'Chaque promotion a son montant minimum. Une fois publié, il ne peut plus être modifié.'],
  ['Vous enregistrez votre engagement', 'Choisissez un montant égal ou supérieur au minimum de votre promotion. Une confirmation vous est envoyée.'],
  ['Le comptable confirme la retenue', 'Après la retenue sur salaire, chaque prélèvement est confirmé et conservé dans l’historique.'],
];

const ROLES = [
  ['Enseignant', 'Crée son compte, consulte les événements et enregistre son engagement.'],
  ['AE', 'Désigné par l’administration pour une promotion : publie le montant minimum et suit les engagements de ses collègues.'],
  ['Comptable', 'Suit tous les ateliers, confirme les prélèvements réellement effectués et produit les documents PDF.'],
  ['Direction', 'Supervise les événements, les rapports et les archives.'],
  ['Administration', 'Vérifie les inscriptions, désigne les AE et ouvre les événements.'],
];

const PRINCIPLES = [
  ['Un engagement n’est pas un paiement', 'La plateforme n’encaisse rien : elle enregistre ce que vous acceptez de contribuer.'],
  ['Chaque opération est tracée', 'Montants publiés, engagements et prélèvements sont datés et conservés.'],
  ['Vos données restent protégées', 'Chacun ne voit que ce que son rôle l’autorise à voir.'],
];

const ghost = 'btn border border-white/40 text-white hover:bg-white/10';

export function Landing() {
  return (
    <div className="bg-cream text-ink">
      {/* ---------- Ouverture ---------- */}
      <section className="bg-brand-900 text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
          <Link href="/" className="flex items-center gap-3">
            <Logo size={44} />
            <span className="font-serif text-lg font-bold leading-none sm:text-xl">FUNÉRARIUM<br className="sm:hidden" /> DAV-AMEN</span>
          </Link>
          <nav className="flex items-center gap-6 text-sm" aria-label="Navigation de la page d’accueil">
            <a href="#deroulement" className="hidden text-white/80 hover:text-white sm:inline">Comment ça se passe</a>
            <a href="#roles" className="hidden text-white/80 hover:text-white sm:inline">Chacun son rôle</a>
            <Link href="/connexion" className={`${ghost} btn-sm whitespace-nowrap`}>Se connecter</Link>
          </nav>
        </header>

        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 lg:grid-cols-[1.35fr_1fr] lg:pb-28 lg:pt-14">
          <div className="hero-in">
            <h1 className="max-w-[18ch] font-serif text-4xl font-bold leading-[1.06] !text-white sm:text-5xl lg:text-[3.6rem]">
              Quand un collègue perd un proche, nous répondons ensemble.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/85">
              FUNÉRARIUM DAV-AMEN organise les cotisations de solidarité des enseignants du Complexe Polytechnique DAV-AMEN,
              avec clarté et en toute transparence.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/connexion" className="btn-accent w-full px-6 py-3 text-base sm:w-auto">Se connecter</Link>
              <Link href="/inscription" className={`${ghost} w-full px-6 py-3 text-base sm:w-auto`}>Créer mon compte</Link>
            </div>
            <p className="mt-6 max-w-md border-l-2 border-gold pl-4 text-sm leading-relaxed text-white/80">
              Aucun paiement en ligne. Vous indiquez le montant que vous acceptez de voir retenu sur votre salaire.
            </p>
          </div>

          <div className="hero-in flex justify-center" style={{ animationDelay: '.18s' }}>
            <div className="rounded-full border border-gold/60 p-3">
              <div className="rounded-full border-4 border-gold p-2">
                <Logo size={230} />
              </div>
            </div>
          </div>
        </div>
        <div className="h-1.5 bg-gold" />
      </section>

      {/* ---------- Déroulement ---------- */}
      <section id="deroulement" className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <h2 className="text-3xl font-bold sm:text-4xl">Comment ça se passe</h2>
          <p className="mt-4 max-w-sm leading-relaxed text-ink-soft">
            De l’ouverture du dossier à la retenue sur salaire, chaque étape est visible et conservée.
          </p>
        </div>
        <ol className="ml-4 border-l-2 border-gold/70">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="relative pb-9 pl-9 last:pb-0">
              <span className="absolute -left-[19px] top-0 grid h-9 w-9 place-items-center rounded-full bg-brand-900 font-serif text-lg font-bold text-gold ring-4 ring-cream">
                {i + 1}
              </span>
              <h3 className="font-serif text-2xl font-bold leading-tight text-brand-900">{title}</h3>
              <p className="mt-1.5 max-w-lg leading-relaxed text-ink-soft">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Principes ---------- */}
      <section className="border-y border-line bg-brand-50">
        <div className="mx-auto grid max-w-6xl divide-y divide-brand-900/15 px-5 md:grid-cols-3 md:divide-x md:divide-y-0">
          {PRINCIPLES.map(([title, text]) => (
            <div key={title} className="py-8 md:px-8 md:first:pl-0 md:last:pr-0">
              <h3 className="font-serif text-xl font-bold text-brand-900">{title}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Rôles ---------- */}
      <section id="roles" className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <h2 className="text-3xl font-bold sm:text-4xl">Chacun son rôle</h2>
          <p className="mt-4 max-w-sm leading-relaxed text-ink-soft">
            Les menus et les informations affichés dépendent de votre profil.
          </p>
        </div>
        <dl>
          {ROLES.map(([role, text]) => (
            <div key={role} className="grid gap-1 border-t border-line py-5 first:border-t-2 first:border-brand-900 sm:grid-cols-[10rem_1fr] sm:gap-6">
              <dt className="font-serif text-xl font-bold text-brand-900">{role}</dt>
              <dd className="leading-relaxed text-ink-soft">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------- Appel final + pied de page ---------- */}
      <section className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14">
          <div>
            <h2 className="font-serif text-3xl font-bold !text-white sm:text-4xl">Vous enseignez à DAV-AMEN ?</h2>
            <p className="mt-2 max-w-lg text-white/80">Créez votre compte en quelques minutes. L’administration l’activera après vérification.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/inscription" className="btn-accent px-6 py-3 text-base">Créer mon compte</Link>
            <Link href="/connexion" className={`${ghost} px-6 py-3 text-base`}>Se connecter</Link>
          </div>
        </div>
        <div className="border-t border-white/15">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5 py-6 text-sm text-white/70">
            <Logo size={32} />
            <p>Complexe Polytechnique DAV-AMEN<br />Plateforme de solidarité des enseignants</p>
          </div>
        </div>
      </section>
    </div>
  );
}
