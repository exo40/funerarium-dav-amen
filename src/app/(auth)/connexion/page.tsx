import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { AuthShell } from '@/components/AuthShell';
import { LoginForm } from '@/components/LoginForm';

export const metadata = { title: 'Connexion' };

export default async function ConnexionPage({ searchParams }: { searchParams: Promise<{ expire?: string; erreur?: string }> }) {
  const sp = await searchParams;
  return (
    <AuthShell>
      <h2 className="text-3xl font-bold">Connexion</h2>
      <p className="mb-5 mt-1 text-sm text-ink-soft">Un seul accès pour tous les profils.</p>
      {sp.expire && <p className="notice mb-4">Votre session a expiré après une période d’inactivité. Reconnectez-vous.</p>}
      {sp.erreur && <p className="notice-error mb-4">Lien invalide ou expiré. Recommencez la procédure.</p>}
      <LoginForm/>
      <p className="mt-4 text-center text-sm">
        Nouvel enseignant ? <Link href="/inscription" className="font-bold text-brand-900 hover:underline">Créer mon compte</Link>
      </p>
      <p className="notice mt-4"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        Pour votre sécurité, la session expire après une période d’inactivité.</p>
    </AuthShell>
  );
}
