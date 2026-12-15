import { SUPABASE_URL, SUPABASE_KEY } from './env';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_PATHS = ['/connexion', '/inscription', '/mot-de-passe-oublie', '/compte-en-attente', '/auth/callback', '/auth/confirm', '/robots.txt'];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list: { name: string; value: string; options: CookieOptions }[]) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getUser() valide le jeton auprès de Supabase (ne jamais se fier à getSession() côté serveur)
  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;

  // Expiration d'inactivité contrôlée côté serveur (en plus du minuteur navigateur)
  const IDLE_MS = Number(process.env.NEXT_PUBLIC_IDLE_MINUTES ?? 20) * 60_000;
  const last = Number(request.cookies.get('dav_last')?.value ?? 0);
  if (user && last && Date.now() - last > IDLE_MS) {
    await supabase.auth.signOut();
    const url = request.nextUrl.clone();
    url.pathname = '/connexion';
    url.search = '?expire=1';
    const out = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => out.cookies.set(c));
    out.cookies.delete('dav_last');
    return out;
  }
  const isPublic = path === '/' || PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + '/'));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = '/connexion';
    url.search = '';
    const out = NextResponse.redirect(url);
    out.cookies.delete('dav_last');
    return out;
  }
  if (user && (path === '/connexion' || path === '/inscription')) {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    return NextResponse.redirect(url);
  }
  if (!user) {
    response.cookies.delete('dav_last'); // pas de session = pas de minuteur d'inactivité périmé
  } else {
    response.cookies.set('dav_last', String(Date.now()), {
      httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/',
    });
  }
  return response;
}
