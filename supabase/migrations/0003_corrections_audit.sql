-- Corrections issues de l'audit (CQ-02, SEC-02, SEC-03, REQ-06). Rejouable sans risque.

-- CQ-02 : un AE ne peut être affecté qu'à SA promotion d'enseignant
create or replace function admin_assign_ae(p_user uuid, p_promotion int)
returns void language plpgsql security definer set search_path = public as $$
declare v_old uuid; v_own int;
begin
  perform require_role('admin');
  if not exists (select 1 from users where id = p_user and status = 'actif' and role in ('enseignant','ae')) then
    raise exception 'Le compte doit être un enseignant actif.';
  end if;
  select promotion_id into v_own from teacher_assignments where teacher_id = p_user and ended_at is null;
  if v_own is null then raise exception 'Cet utilisateur n''est pas un enseignant affecté.'; end if;
  if v_own <> p_promotion then
    raise exception 'La promotion de l''AE doit être celle de son affectation actuelle. Corrigez d''abord son affectation.';
  end if;

  select user_id into v_old from ae_assignments where promotion_id = p_promotion and ended_at is null;
  if v_old is not null and v_old <> p_user then
    update ae_assignments set ended_at = now() where user_id = v_old and ended_at is null;
    update users set role = 'enseignant' where id = v_old;
  end if;
  update ae_assignments set ended_at = now() where user_id = p_user and ended_at is null;

  insert into ae_assignments (user_id, promotion_id, assigned_by) values (p_user, p_promotion, auth.uid());
  update users set role = 'ae' where id = p_user;
  perform log_audit('ae_attribue', 'user', p_user::text,
                    jsonb_build_object('promotion_id', p_promotion, 'remplace', v_old));
end $$;

-- SEC-02 : status_reason et created_at protégés
create or replace function guard_user_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is not null and app_role() is distinct from 'admin' then
    if new.role <> old.role or new.status <> old.status or new.email <> old.email or new.id <> old.id
       or new.status_reason is distinct from old.status_reason or new.created_at <> old.created_at then
      raise exception 'Modification de rôle, statut ou email réservée à l''administration.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- SEC-03 : seule la colonne « lu » d'une notification est modifiable
revoke update on notifications from anon, authenticated;
grant update (lu) on notifications to authenticated;

-- REQ-06 : stockage privé des PDF archivés
insert into storage.buckets (id, name, public) values ('documents', 'documents', false) on conflict (id) do nothing;
drop policy if exists documents_staff_read  on storage.objects;
drop policy if exists documents_staff_write on storage.objects;
create policy documents_staff_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and public.app_role() in ('admin','direction','comptable'));
create policy documents_staff_write on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and public.app_role() in ('admin','direction','comptable'));
