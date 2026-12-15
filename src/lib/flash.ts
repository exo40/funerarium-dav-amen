import { cookies } from 'next/headers';

type Flash = { kind: 'ok' | 'erreur'; message: string };

/** Message affiché une seule fois après une action (cookie court, jamais dans l'adresse de la page). */
export async function setFlash(kind: Flash['kind'], message: string) {
  const value = Buffer.from(JSON.stringify({ kind, message })).toString('base64url');
  (await cookies()).set('flash', value, { path: '/', maxAge: 30, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' });
}

export async function readFlash(): Promise<Flash | null> {
  const v = (await cookies()).get('flash')?.value;
  if (!v) return null;
  try {
    const o = JSON.parse(Buffer.from(v, 'base64url').toString());
    if ((o.kind === 'ok' || o.kind === 'erreur') && typeof o.message === 'string') return { kind: o.kind, message: o.message.slice(0, 300) };
  } catch { /* cookie illisible : ignoré */ }
  return null;
}

/** Les messages métier (en français) passent tels quels ; les erreurs techniques de la base sont remplacées. */
export function friendlyError(msg: string): string {
  if (/duplicate key|already exists/i.test(msg)) return 'Cette opération a déjà été effectuée.';
  if (/row-level security|permission denied|42501/i.test(msg)) return 'Action non autorisée.';
  if (/violates|constraint|relation |column |syntax|null value|JWT|PGRST|invalid input/i.test(msg)) return 'Une erreur est survenue. Réessayez ou contactez l’administration.';
  return msg;
}
