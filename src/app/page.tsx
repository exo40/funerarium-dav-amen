import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ROLE_HOME, type Role } from '@/lib/roles';
import { Landing } from '@/components/Landing';

export const metadata: Metadata = {
  title: { absolute: 'FUNÉRARIUM DAV-AMEN — Solidarité des enseignants' },
  description: 'Plateforme de solidarité et de gestion des cotisations funéraires des enseignants du Complexe Polytechnique DAV-AMEN.',
};

// Visiteur : page d'accueil. Utilisateur connecté : direction vers son espace.
export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <Landing />;

  let { data: profile } = await supabase.from('users').select('role,status').eq('id', user.id).maybeSingle();
  if (!profile) {
    // compte créé avant l'installation de la base : le profil est recréé automatiquement
    await supabase.rpc('ensure_profile');
    ({ data: profile } = await supabase.from('users').select('role,status').eq('id', user.id).maybeSingle());
  }
  if (!profile || profile.status !== 'actif') redirect('/compte-en-attente');
  redirect(ROLE_HOME[profile.role as Role]);
}
