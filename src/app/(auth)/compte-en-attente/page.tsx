import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Hourglass } from 'lucide-react';
import { AuthShell } from '@/components/AuthShell';
import { createClient } from '@/lib/supabase/server';
import { ROLE_HOME, type Role } from '@/lib/roles';
import { signOut } from '../actions';

export const metadata = { title: 'Compte en attente' };

export default async function Page({ searchParams }: { searchParams: Promise<{ confirme?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let status: string | null = null;
  let reason: string | null = null;

  if (user) {
    let { data } = await supabase.from('users').select('status,status_reason,role').eq('id', user.id).maybeSingle();
    if (!data) {
      await supabase.rpc('ensure_profile');
      ({ data } = await supabase.from('users').select('status,status_reason,role').eq('id', user.id).maybeSingle());
    }
    if (data?.status === 'actif') redirect(ROLE_HOME[data.role as Role]);
    status = data?.status ?? null;
    reason = data?.status_reason ?? null;
  }
  const blocked = status === 'suspendu' || status === 'desactive';

  return (
    <AuthShell>
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-gold-soft text-gold-dark">
        <Hourglass className="h-6 w-6" aria-hidden />
      </div>
      {sp.confirme && <p role="status" className="notice-ok mb-4">Votre adresse email est confirmée.</p>}
      <h2 className="text-3xl font-bold">{blocked ? 'Compte non actif' : 'Compte en attente'}</h2>
      {blocked ? (
        <p className="mt-2 text-sm text-ink-soft">
          Votre compte est {status === 'suspendu' ? 'suspendu' : 'désactivé'}.{reason ? ` Motif : ${reason}.` : ''} Contactez l’administration de l’école.
        </p>
      ) : (
        <p className="mt-2 text-sm text-ink-soft">
          Votre inscription a bien été reçue. L’administration doit vérifier vos informations (atelier, promotion) avant d’activer votre compte.
          Une fois le compte activé, revenez sur cette page ou reconnectez-vous.
        </p>
      )}
      {user?.email && <p className="mt-3 text-sm">Compte : <b>{user.email}</b></p>}
      <div className="mt-6 grid gap-3">
        {user ? (
          <>
            <Link href="/" className="btn-primary w-full">Vérifier à nouveau</Link>
            <form action={signOut}><button className="btn-outline w-full">Se déconnecter</button></form>
          </>
        ) : (
          <Link href="/connexion" className="btn-outline w-full">Aller à la connexion</Link>
        )}
      </div>
    </AuthShell>
  );
}
