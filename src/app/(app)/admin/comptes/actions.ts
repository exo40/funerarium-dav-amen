'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { setFlash, friendlyError } from '@/lib/flash';

const ALLOWED = ['actif', 'suspendu', 'desactive', 'en_attente'];

export async function setAccountStatus(fd: FormData) {
  const userId = String(fd.get('user_id') ?? '');
  const status = String(fd.get('status') ?? '');
  const motif = String(fd.get('motif') ?? '').trim() || null;
  if (!userId || !ALLOWED.includes(status)) return;
  if ((status === 'suspendu' || status === 'desactive') && !motif) {
    await setFlash('erreur', 'Un motif est obligatoire pour suspendre ou désactiver un compte.');
    redirect('/admin/comptes');
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_set_account_status', { p_user: userId, p_status: status, p_motif: motif });
  if (error) { await setFlash('erreur', friendlyError(error.message)); redirect('/admin/comptes'); }
  await setFlash('ok', 'Statut du compte mis à jour.');

  revalidatePath('/admin/comptes');
  revalidatePath('/admin');
}
