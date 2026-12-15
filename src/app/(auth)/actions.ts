 'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { siteOrigin as siteUrl } from '@/lib/origin';
import { createClient } from '@/lib/supabase/server';
import { ROLE_HOME, type Role } from '@/lib/roles';

export type FormState = { error?: string; success?: string } | null;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[\d\s().-]{8,20}$/;
const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

export async function signIn(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, 'email').toLowerCase();
  const password = String(fd.get('password') ?? '');
  if (!email || !password) return { error: 'Renseignez votre email et votre mot de passe.' };

  const supabase = await createClient();
  const { data: auth, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return {
      error: /not confirmed/i.test(error.message)
        ? 'Confirmez votre adresse email (lien reçu par mail) avant de vous connecter.'
        : 'Email ou mot de passe incorrect.',
    };
  }
  const [, { data: profile }] = await Promise.all([
    supabase.rpc('log_session_event', { p_action: 'connexion' }),
    supabase.from('users').select('role,status').eq('id', auth.user!.id).maybeSingle(),
  ]);
  // profil illisible ou compte non actif : la page d'accueil décide (réparation du profil, page d'attente)
  redirect(profile?.status === 'actif' ? ROLE_HOME[profile.role as Role] : '/');
}

export async function signUp(_prev: FormState, fd: FormData): Promise<FormState> {
  const nom = str(fd, 'nom');
  const prenom = str(fd, 'prenom');
  const email = str(fd, 'email').toLowerCase();
  const telephone = str(fd, 'telephone');
  const whatsapp = str(fd, 'whatsapp') || telephone;
  const promotionId = Number(str(fd, 'promotion_id'));
  const password = String(fd.get('password') ?? '');
  const confirm = String(fd.get('confirm') ?? '');

  if (str(fd, 'website')) redirect('/compte-en-attente?nouveau=1'); // champ piège rempli = robot
  if (nom.length < 2 || prenom.length < 2) return { error: 'Indiquez votre nom et votre prénom.' };
  if (!EMAIL_RE.test(email)) return { error: 'Adresse email invalide.' };
  if (!PHONE_RE.test(telephone)) return { error: 'Numéro de téléphone invalide.' };
  if (!PHONE_RE.test(whatsapp)) return { error: 'Numéro WhatsApp invalide.' };
  if (!Number.isInteger(promotionId) || promotionId <= 0) return { error: 'Choisissez votre atelier et votre promotion.' };
  if (password.length < 8) return { error: 'Le mot de passe doit contenir au moins 8 caractères.' };
  if (password !== confirm) return { error: 'Les deux mots de passe ne correspondent pas.' };

  const supabase = await createClient();
  // Le rôle n'est PAS transmis : la base crée toujours un enseignant « en attente » (§3.1).
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { nom, prenom, telephone, whatsapp, promotion_id: promotionId },
      emailRedirectTo: `${await siteUrl()}/auth/callback?next=/`,
    },
  });
  if (error) {
    console.error('[SIGNUP_SUPABASE_ERROR]', {
      message: error.message,
      code: error.code,
      status: error.status,
      name: error.name,
    });

    return {
      error: /already|registered/i.test(error.message)
        ? 'Un compte existe déjà avec cette adresse email.'
        : 'Impossible de créer le compte pour le moment. Vérifiez vos informations et réessayez.',
    };
  }
  redirect('/compte-en-attente?nouveau=1');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.rpc('log_session_event', { p_action: 'deconnexion' });
  await supabase.auth.signOut(); // invalide la session
  (await cookies()).delete('dav_last');
  redirect('/connexion');
}

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, 'email').toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: 'Adresse email invalide.' };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteUrl()}/auth/callback?next=/reinitialiser-mot-de-passe`,
  });
  // Réponse identique que le compte existe ou non (pas d'énumération des comptes)
  return { success: 'Si un compte existe avec cette adresse, un lien de réinitialisation vient d’être envoyé.' };
}

export async function updatePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get('password') ?? '');
  const confirm = String(fd.get('confirm') ?? '');
  if (password.length < 8) return { error: 'Le mot de passe doit contenir au moins 8 caractères.' };
  if (password !== confirm) return { error: 'Les deux mots de passe ne correspondent pas.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: 'Lien expiré ou invalide. Recommencez la procédure.' };
  redirect('/');
}
