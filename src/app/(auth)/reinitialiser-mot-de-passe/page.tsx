import { AuthShell } from '@/components/AuthShell';
import { ResetForm } from '@/components/ResetForm';

export const metadata = { title: 'Nouveau mot de passe' };

// Accessible uniquement avec la session créée par /auth/callback (middleware)
export default function Page() {
  return (
    <AuthShell>
      <h2 className="text-3xl font-bold">Nouveau mot de passe</h2>
      <p className="mb-5 mt-1 text-sm text-ink-soft">Choisissez un mot de passe d’au moins 8 caractères.</p>
      <ResetForm />
    </AuthShell>
  );
}
