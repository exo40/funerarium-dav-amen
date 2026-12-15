/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { eventTitle, promotionLabel, LIEN_LABEL } from '@/lib/format';
import { renderPdf, type PdfInput } from '@/lib/pdfReport';

const TYPES = ['global', 'engagements', 'prelevements', 'bilan'];
const NIVEAUX = ['seconde', 'premiere', 'terminale'];
const one = (r: any) => (Array.isArray(r) ? r[0] ?? null : r);

// GET = aperçu (aucune écriture) · POST = génération + archivage du PDF figé
async function handle(req: NextRequest, save: boolean) {
  const sp = (save ? await req.formData() : req.nextUrl.searchParams) as unknown as { get(k: string): string | null };
  const eventId = sp.get('event') ?? '', type = sp.get('type') ?? 'global', scope = sp.get('scope') ?? 'etablissement';
  if (!TYPES.includes(type)) return new NextResponse('Type inconnu', { status: 400 });

  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new NextResponse('Non connecté', { status: 401 });
  const { data: me } = await sb.from('users').select('role,status,nom,prenom').eq('id', user.id).single();
  if (!me || me.status !== 'actif' || !['comptable', 'admin', 'direction'].includes(me.role)) return new NextResponse('Accès refusé', { status: 403 });

  const { data: ev } = await sb.from('funeral_events').select('*').eq('id', eventId).maybeSingle();
  if (!ev) return new NextResponse('Événement introuvable', { status: 404 });

  const { data: pr } = await sb.from('promotions').select('id,niveau,workshop_id,workshop:workshops(nom)');
  const promos: Record<number, { label: string; workshop_id: number; order: number; atelier: string }> = {};
  (pr ?? []).forEach((p: any) => {
    promos[p.id] = { label: promotionLabel(p), workshop_id: p.workshop_id, order: p.workshop_id * 10 + NIVEAUX.indexOf(p.niveau), atelier: one(p.workshop)?.nom ?? '' };
  });
  const [kind, val] = scope.split(':');
  const ids = Object.keys(promos).map(Number).filter((i) => kind === 'workshop' ? promos[i].workshop_id === Number(val) : kind === 'promotion' ? i === Number(val) : true);
  const { data: rows } = await sb.from('deductions')
    .select('montant,statut,promotion_id,confirmed_at,teacher:users!teacher_id(nom,prenom)')
    .eq('event_id', eventId).in('promotion_id', ids).limit(2000);

  const { data: rl } = await sb.from('contribution_rules').select('promotion_id,montant_minimum,version').eq('event_id', eventId).order('version');
  const minimums: Record<string, number> = {};
  (rl ?? []).forEach((r: any) => { if (promos[r.promotion_id]) minimums[promos[r.promotion_id].label] = r.montant_minimum; });

  const perimetre = kind === 'workshop' ? `Atelier : ${Object.values(promos).find((p) => p.workshop_id === Number(val))?.atelier ?? ''}`
    : kind === 'promotion' ? `Promotion : ${promos[Number(val)]?.label ?? ''}` : 'Tout l’établissement';

  const id = crypto.randomUUID();
  const input: PdfInput = {
    type: type as PdfInput['type'], title: eventTitle(ev), nature: ev.nature, lien: LIEN_LABEL[ev.lien_familial] ?? '',
    dateDeces: ev.date_deces, dateLimite: ev.date_limite, statutEvent: ev.statut, perimetre,
    rows: (rows ?? []).map((r: any) => ({
      teacher: `${one(r.teacher)?.nom ?? ''} ${one(r.teacher)?.prenom ?? ''}`.trim(), promo: promos[r.promotion_id].label,
      order: promos[r.promotion_id].order, montant: r.montant, statut: r.statut, confirmedAt: r.confirmed_at,
    })),
    docRef: id.slice(0, 8).toUpperCase(), archived: save, by: `${me.nom} ${me.prenom}`, minimums,
  };
  const bytes = await renderPdf(input);

  if (save) {
    const path = `${eventId}/${id}.pdf`;
    const up = await sb.storage.from('documents').upload(path, bytes, { contentType: 'application/pdf' });
    const { error: dErr } = await sb.from('documents').insert({
      id, event_id: eventId, type, portee: kind === 'workshop' ? 'atelier' : kind === 'promotion' ? 'promotion' : 'etablissement',
      workshop_id: kind === 'workshop' ? Number(val) : null, promotion_id: kind === 'promotion' ? Number(val) : null,
      storage_path: up.error ? null : path, generated_by: user.id,
    });
    if (dErr) return new NextResponse('Archivage impossible : ' + dErr.message, { status: 500 });
  }
  return new NextResponse(Buffer.from(bytes), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="funerarium-${type}-${input.docRef}.pdf"`, 'Cache-Control': 'private, no-store' },
  });
}

export const GET = (r: NextRequest) => handle(r, false);
export const POST = (r: NextRequest) => handle(r, true);
