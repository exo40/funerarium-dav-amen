import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Ouvre un PDF archivé (figé) : accès réservé au personnel via la RLS de `documents`
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new NextResponse('Non connecté', { status: 401 });
  const { data: doc } = await sb.from('documents').select('storage_path').eq('id', id).maybeSingle();
  if (!doc?.storage_path) return new NextResponse('Document introuvable', { status: 404 });
  const { data, error } = await sb.storage.from('documents').createSignedUrl(doc.storage_path, 60);
  if (error || !data) return new NextResponse('Lecture impossible', { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
