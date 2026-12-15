import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { ForgotForm } from '@/components/ForgotForm';

export const metadata = { title: 'Mot de passe oublié' };

export default function Page() {
  return (
    <AuthShell>
      <h2 className="text-3xl font-bold">Mot de passe oublié</h2>
      <p className="mb-5 mt-1 text-sm text-ink-soft">Saisissez votre email pour recevoir un lien de réinitialisation.</p>
      <ForgotForm />
      <p className="mt-4 text-center text-sm"><Link href="/connexion" className="font-bold text-brand-900 hover:underline">Retour à la connexion</Link></p>
    </AuthShell>
  );
}
