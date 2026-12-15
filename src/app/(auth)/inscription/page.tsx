import Link from 'next/link';
import { AuthShell } from '@/components/AuthShell';
import { RegisterForm, type WorkshopOption } from '@/components/RegisterForm';
import { createClient } from '@/lib/supabase/server';

export const metadata = { title: 'Créer mon compte' };

export default async function InscriptionPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('workshops')
    .select('id,nom,category_id,numero,promotions(id,niveau)')
    .eq('actif', true)
    .order('category_id').order('numero');

  return (
    <AuthShell>
      <h2 className="text-3xl font-bold">Créer mon compte</h2>
      <p className="mb-5 mt-1 text-sm text-ink-soft">Chaque enseignant crée lui-même son compte.</p>
      {(error || !data?.length) && (
        <p role="alert" className="notice-error mb-4">
          La liste des ateliers n’a pas pu être chargée. Réessayez dans un instant ou contactez l’administration.
        </p>
      )}
      <RegisterForm workshops={(data ?? []) as WorkshopOption[]} />
      <p className="mt-4 text-center text-sm">
        Déjà inscrit ? <Link href="/connexion" className="font-bold text-brand-900 hover:underline">Se connecter</Link>
      </p>
    </AuthShell>
  );
}
