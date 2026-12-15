import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { originFromRequest } from '@/lib/origin';

const TYPES = ['signup', 'email', 'recovery', 'invite', 'magiclink', 'email_change'];

// Lien reçu par e-mail (confirmation d'inscription, mot de passe oublié) : fonctionne depuis n'importe quel appareil ou application.
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const tokenHash = sp.get('token_hash'), type = sp.get('type') ?? '';
  const origin = originFromRequest(request);

  if (tokenHash && TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type: type as EmailOtpType, token_hash: tokenHash });
    if (!error) {
      const dest = type === 'recovery' ? '/reinitialiser-mot-de-passe' : '/compte-en-attente?confirme=1';
      return NextResponse.redirect(`${origin}${dest}`);
    }
  }
  return NextResponse.redirect(`${origin}/connexion?erreur=lien`);
}
