'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { setFlash, friendlyError } from '@/lib/flash';

type SB = Awaited<ReturnType<typeof createClient>>;
type Res = PromiseLike<{ error: { message: string } | null }> | { error: { message: string } | null };
const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const int = (fd: FormData, k: string) => parseInt(s(fd, k), 10);
const safe = (p: string) => (p.startsWith('/') && !p.startsWith('//') ? p : '/');

async function act(path: string, ok: string, fn: (sb: SB, uid: string) => Res) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/connexion');
  const { error } = await fn(sb, user.id);
  revalidatePath('/', 'layout');
  const u = new URL(safe(path), 'http://local');
  u.searchParams.delete('ok');
  u.searchParams.delete('erreur');
  await setFlash(error ? 'erreur' : 'ok', error ? friendlyError(error.message) : ok);
  redirect(u.pathname + u.search);
}
const bad = (m: string) => ({ error: { message: m } });

export async function commit(fd: FormData) {
  const base = ['/ae', '/enseignant'].includes(s(fd, 'base')) ? s(fd, 'base') : '/enseignant';
  const ev = s(fd, 'event_id'), m = int(fd, 'montant');
  await act(`${base}/evenements/${ev}`, 'Engagement enregistré.', (sb, uid) =>
    m > 0 ? sb.from('contributions').insert({ event_id: ev, teacher_id: uid, montant: m }) : bad('Montant invalide.'));
}
export async function publishMin(fd: FormData) {
  const ev = s(fd, 'event_id'), m = int(fd, 'montant');
  await act(`/ae/evenements/${ev}`, 'Montant minimum publié et verrouillé.', (sb) =>
    m > 0 ? sb.rpc('publish_minimum', { p_event: ev, p_montant: m }) : bad('Montant invalide.'));
}
export async function createEvent(fd: FormData) {
  await act('/admin/evenements', 'Événement créé (brouillon).', (sb, uid) => sb.from('funeral_events').insert({
    beneficiaire_nom: s(fd, 'nom').toUpperCase(), beneficiaire_prenom: s(fd, 'prenom'), nature: s(fd, 'nature') || 'Décès',
    lien_familial: s(fd, 'lien'), date_deces: s(fd, 'date_deces'), description: s(fd, 'description') || null,
    date_lancement: s(fd, 'date_lancement'), date_limite: s(fd, 'date_limite'), created_by: uid }));
}
export async function eventStatus(fd: FormData) {
  await act(s(fd, 'path'), 'Statut mis à jour.', (sb) =>
    sb.rpc('change_event_status', { p_event: s(fd, 'event_id'), p_new: s(fd, 'statut') }));
}
export async function correctMin(fd: FormData) {
  await act(s(fd, 'path'), 'Minimum corrigé (nouvelle version).', (sb) => sb.rpc('correct_minimum',
    { p_event: s(fd, 'event_id'), p_promotion: int(fd, 'promotion_id'), p_montant: int(fd, 'montant'), p_motif: s(fd, 'motif') }));
}
export async function correctAmount(fd: FormData) {
  await act(s(fd, 'path'), 'Engagement corrigé.', (sb) => sb.rpc('correct_contribution',
    { p_contribution: s(fd, 'contribution_id'), p_new_amount: int(fd, 'montant'), p_motif: s(fd, 'motif') }));
}
export async function setDeduction(fd: FormData) {
  await act(s(fd, 'path'), 'Prélèvement mis à jour.', (sb) => sb.rpc('set_deduction_status',
    { p_deduction: s(fd, 'id'), p_statut: s(fd, 'statut'), p_motif: s(fd, 'motif') || null }));
}
export async function assignAe(fd: FormData) {
  await act('/admin/affectation-ae', 'AE affecté.', (sb) =>
    sb.rpc('admin_assign_ae', { p_user: s(fd, 'user_id'), p_promotion: int(fd, 'promotion_id') }));
}
export async function removeAe(fd: FormData) {
  await act('/admin/affectation-ae', 'Rôle AE retiré.', (sb) => sb.rpc('admin_remove_ae', { p_user: s(fd, 'user_id') }));
}
export async function moveTeacher(fd: FormData) {
  await act('/admin/affectation-ae', 'Affectation corrigée.', (sb) => sb.rpc('admin_change_assignment',
    { p_teacher: s(fd, 'user_id'), p_promotion: int(fd, 'promotion_id'), p_motif: s(fd, 'motif') || null }));
}
export async function setRole(fd: FormData) {
  await act('/admin/roles', 'Rôle modifié.', async (sb) => {
    const { data } = await sb.from('users').select('id').eq('email', s(fd, 'email').toLowerCase()).maybeSingle();
    if (!data) return bad('Aucun compte avec cet email.');
    return sb.rpc('admin_set_sensitive_role', { p_user: data.id, p_role: s(fd, 'role') });
  });
}
export async function addWorkshop(fd: FormData) {
  await act('/admin/ateliers', 'Atelier ajouté avec ses 3 promotions.', async (sb) => {
    const cat = int(fd, 'category_id');
    const { data: last } = await sb.from('workshops').select('numero').eq('category_id', cat).order('numero', { ascending: false }).limit(1).maybeSingle();
    const { data: w, error } = await sb.from('workshops').insert({ category_id: cat, nom: s(fd, 'nom'), numero: (last?.numero ?? 0) + 1 }).select('id').single();
    if (error || !w) return { error: error ?? { message: 'Échec.' } };
    return sb.from('promotions').insert(['seconde', 'premiere', 'terminale'].map((niveau) => ({ workshop_id: w.id, niveau })));
  });
}
export async function toggleWorkshop(fd: FormData) {
  await act('/admin/ateliers', 'Atelier mis à jour.', (sb) =>
    sb.from('workshops').update({ actif: s(fd, 'actif') === 'true' }).eq('id', int(fd, 'id')));
}
export async function markRead(fd: FormData) {
  await act(s(fd, 'path'), 'Notifications marquées comme lues.', (sb, uid) =>
    sb.from('notifications').update({ lu: true }).eq('user_id', uid).eq('lu', false));
}
export async function updateProfile(fd: FormData) {
  await act(s(fd, 'path'), 'Profil mis à jour.', (sb, uid) => sb.from('users').update({
    nom: s(fd, 'nom').toUpperCase(), prenom: s(fd, 'prenom'), telephone: s(fd, 'telephone') || null, whatsapp: s(fd, 'whatsapp') || null,
  }).eq('id', uid));
}
export async function renameWorkshop(fd: FormData) {
  await act('/admin/ateliers', 'Atelier renommé.', (sb) =>
    s(fd, 'nom') ? sb.from('workshops').update({ nom: s(fd, 'nom') }).eq('id', int(fd, 'id')) : bad('Nom invalide.'));
}
