import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="card max-w-md p-8 text-center">
        <p className="text-sm font-bold text-gold-dark">Erreur 404</p>
        <h1 className="mt-1 text-3xl font-bold">Page introuvable</h1>
        <p className="mt-2 text-sm text-ink-soft">Cette page n’existe pas ou a été déplacée.</p>
        <Link href="/" className="btn-primary mt-6">Retour à l’accueil</Link>
      </div>
    </main>
  );
}
