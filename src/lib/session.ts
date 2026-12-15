import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { promotionLabel } from '@/lib/format';
import type { AccountStatus, Role } from '@/lib/roles';

export type CurrentUser = {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  telephone: string | null;
  whatsapp: string | null;
  role: Role;
  status: AccountStatus;
  promotionId: number | null;
  promotion: string; // "Terminale DWM"
};

/** Utilisateur connecté + profil (mis en cache le temps d'une requête). Redirige vers la connexion sinon. */
export const requireUser: () => Promise<CurrentUser> = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/connexion');

  // Profil et affectation demandés en même temps
  const [{ data: profile }, { data: assignment }] = await Promise.all([
    supabase.from('users').select('id,email,nom,prenom,telephone,whatsapp,role,status').eq('id', user.id).single(),
    supabase.from('teacher_assignments')
      .select('promotion_id, promotion:promotions(niveau, workshop:workshops(nom))')
      .eq('teacher_id', user.id).is('ended_at', null).maybeSingle(),
  ]);
  if (!profile) redirect('/connexion');

  return {
    ...(profile as Omit<CurrentUser, 'promotionId' | 'promotion'>),
    promotionId: assignment?.promotion_id ?? null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    promotion: promotionLabel((assignment as any)?.promotion),
  };
});
