import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { originFromRequest } from '@/lib/origin';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = originFromRequest(request);
  const code = searchParams.get('code');
  const rawNext = searchParams.get('next') ?? '/';
  // évite les redirections ouvertes
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  return NextResponse.redirect(`${origin}/connexion?erreur=lien`);
}
