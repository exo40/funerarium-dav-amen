-- 1) Comptes créés avant l'installation de la base : leur profil manquait, d'où la page d'attente à chaque connexion.
insert into users (id, email, nom, prenom)
select au.id, au.email,
       upper(coalesce(nullif(trim(au.raw_user_meta_data->>'nom'), ''), split_part(au.email, '@', 1))),
       coalesce(nullif(trim(au.raw_user_meta_data->>'prenom'), ''), '-')
from auth.users au
where not exists (select 1 from users u where u.id = au.id);

-- 2) Réparation automatique appelée par l'application si un profil manque encore
create or replace function ensure_profile() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into users (id, email, nom, prenom)
  select au.id, au.email,
         upper(coalesce(nullif(trim(au.raw_user_meta_data->>'nom'), ''), split_part(au.email, '@', 1))),
         coalesce(nullif(trim(au.raw_user_meta_data->>'prenom'), ''), '-')
  from auth.users au where au.id = auth.uid()
  on conflict (id) do nothing;
end $$;
revoke execute on function ensure_profile() from public, anon;
grant  execute on function ensure_profile() to authenticated;

-- 3) Journal de l'événement : les corrections d'engagement y apparaissent aussi
create or replace function correct_contribution(p_contribution uuid, p_new_amount int, p_motif text)
returns void language plpgsql security definer set search_path = public as $$
declare v_c contributions; v_min int;
begin
  perform require_role('admin','direction');
  if coalesce(length(trim(p_motif)),0) < 5 then raise exception 'Un motif est obligatoire.'; end if;
  select * into v_c from contributions where id = p_contribution for update;
  if not found then raise exception 'Engagement introuvable.'; end if;
  select montant_minimum into v_min from contribution_rules where id = v_c.rule_id;
  if p_new_amount < v_min then raise exception 'Le montant ne peut pas être inférieur au minimum (% FCFA).', v_min; end if;

  update contributions set montant = p_new_amount where id = p_contribution;
  update deductions set montant = p_new_amount, updated_at = now(),
         statut = case when statut = 'preleve' then 'corrige' else statut end
   where contribution_id = p_contribution;
  perform log_audit('engagement_corrige', 'contribution', p_contribution::text,
                    jsonb_build_object('event_id', v_c.event_id, 'ancien', v_c.montant, 'nouveau', p_new_amount, 'motif', p_motif));
end $$;
