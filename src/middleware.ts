import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

const isProd = process.env.NODE_ENV === 'production';
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

export async function middleware(request: NextRequest) {
  const res = await updateSession(request);
  // Pas de CSP sur les PDF : elle peut empêcher leur affichage dans le lecteur du navigateur
  if (!request.nextUrl.pathname.startsWith('/api/pdf')) res.headers.set('Content-Security-Policy', CSP);
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|logo.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
