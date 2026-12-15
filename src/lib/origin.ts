import { headers } from 'next/headers';

function build(host: string | null, proto: string | null, fallback: string) {
  if (!host) return fallback;
  const local = /^(localhost|127\.|\[::1\])/.test(host);
  return `${proto?.split(',')[0] ?? (local ? 'http' : 'https')}://${host}`;
}

/** Adresse publique du site, déduite de la requête (jamais d'une variable figée à la construction). */
export async function siteOrigin(): Promise<string> {
  const h = await headers();
  return build(h.get('x-forwarded-host') ?? h.get('host'), h.get('x-forwarded-proto'), (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/$/, ''));
}

export function originFromRequest(req: Request): string {
  const h = req.headers;
  return build(h.get('x-forwarded-host') ?? h.get('host'), h.get('x-forwarded-proto'), new URL(req.url).origin);
}
