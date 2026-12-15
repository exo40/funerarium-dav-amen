-- =====================================================================
-- FUNÉRARIUM DAV-AMEN — Schéma de base de données (cahier des charges v1.1)
-- À exécuter dans Supabase > SQL Editor (ou via `supabase db push`).
--
-- Principes :
--  * Les règles métier « non négociables » (§18) sont appliquées DANS la base,
--    pas seulement dans l'interface : RLS + triggers + fonctions RPC.
--  * Aucun paiement n'est géré : un engagement n'est pas un paiement.
--  * Montants en FCFA, entiers (pas de décimales).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Types
-- ---------------------------------------------------------------------
create type user_role        as enum ('admin','direction','comptable','ae','enseignant');
create type account_status   as enum ('en_attente','actif','suspendu','desactive');
create type promotion_level  as enum ('seconde','premiere','terminale');
create type family_link      as enum ('enseignant','pere','mere','conjoint','enfant','frere_soeur','autre');
-- L'ORDRE des valeurs est important : les transitions ne vont que vers l'avant.
create type event_status     as enum ('brouillon','cotisations_en_cours','engagements_clotures',
                                      'prelevements_en_cours','prelevements_termines','archive');
create type deduction_status as enum ('en_attente','preleve','non_preleve','annule','corrige');

-- ---------------------------------------------------------------------
-- 2. Structure : catégories, ateliers/filières, promotions (§2)
-- ---------------------------------------------------------------------
create table categories (
  id      smallint primary key,
  code    text unique not null,
  libelle text not null
);

create table workshops (
  id          serial primary key,
  category_id smallint not null references categories(id),
  numero      smallint not null,
  nom         text not null,
  actif       boolean not null default true,
  unique (category_id, numero),
  unique (category_id, nom)
);

create table promotions (
  id          serial primary key,
  workshop_id int not null references workshops(id) on delete cascade,
  niveau      promotion_level not null,
  unique (workshop_id, niveau)
);

insert into categories values (1,'general','Enseignement général'),(2,'technique','Enseignement technique');

insert into workshops (category_id, numero, nom) values
  (1,1,'Français'),(1,2,'Mathématiques'),(1,3,'Histoire-Géographie'),(1,4,'PCT'),
  (1,5,'EPS'),(1,6,'Anglais'),(1,7,'SVT'),(1,8,'Philosophie'),
  (2,1,'HR'),(2,2,'MMV'),(2,3,'IMI'),(2,4,'F4'),(2,5,'F3'),(2,6,'DWM');

insert into promotions (workshop_id, niveau)
  select w.id, n.niveau from workshops w cross join (values ('seconde'::promotion_level),('premiere'),('terminale')) n(niveau);
-- => 14 ateliers x 3 promotions = 42 promotions

-- ---------------------------------------------------------------------
-- 3. Utilisateurs, enseignants, affectations (§2.3, §3)
-- ---------------------------------------------------------------------
create table users (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null,
  nom           text not null,
  prenom        text not null,
  telephone     text,
  whatsapp      text,
  role          user_role not null default 'enseignant',
  status        account_status not null default 'en_attente',
  status_reason text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table teachers (
  user_id     uuid primary key references users(id) on delete cascade,
  category_id smallint not null references categories(id)
);

-- Historique des affectations ; UNE seule affectation active par enseignant (§2.3)
create table teacher_assignments (
  id           uuid primary key default gen_random_uuid(),
  teacher_id   uuid not null references users(id) on delete cascade,
  promotion_id int  not null references promotions(id),
  started_at   timestamptz not null default now(),
  ended_at     timestamptz,
  changed_by   uuid references users(id)
);
create unique index one_active_assignment_per_teacher
  on teacher_assignments(teacher_id) where ended_at is null;

-- Affectation des AE, réservée à l'administration (§3.2). Un AE par promotion, une promotion par AE.
create table ae_assignments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id),
  promotion_id int  not null references promotions(id),
  assigned_by  uuid not null references users(id),
  started_at   timestamptz not null default now(),
  ended_at     timestamptz
);
create unique index one_active_ae_per_promotion on ae_assignments(promotion_id) where ended_at is null;
create unique index one_active_promotion_per_ae on ae_assignments(user_id)      where ended_at is null;

-- ---------------------------------------------------------------------
-- 4. Événements, minimums, engagements, prélèvements (§4 à §7)
-- ---------------------------------------------------------------------
create table funeral_events (
  id                 uuid primary key default gen_random_uuid(),
  beneficiaire_nom   text not null,
  beneficiaire_prenom text not null,
  nature             text not null,
  lien_familial      family_link not null,
  date_deces         date not null,
  description        text,
  date_lancement     date not null,
  date_limite        date not null,
  statut             event_status not null default 'brouillon',
  created_by         uuid not null references users(id),
  created_at         timestamptz not null default now(),
  check (date_limite >= date_lancement)
);

-- Minimum publié par l'AE : IMMUABLE. Une correction = nouvelle version (§5.2).
create table contribution_rules (
  id             uuid primary key default gen_random_uuid(),
  event_id       uuid not null references funeral_events(id),
  promotion_id   int  not null references promotions(id),
  montant_minimum int not null check (montant_minimum > 0),
  version        int  not null default 1,
  published_by   uuid not null references users(id),
  published_at   timestamptz not null default now(),
  correction_motif text,
  authorized_by  uuid references users(id),
  unique (event_id, promotion_id, version),
  check (version = 1 or (correction_motif is not null and authorized_by is not null))
);

create table contributions (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references funeral_events(id),
  teacher_id   uuid not null references users(id),
  promotion_id int  not null references promotions(id),   -- photo de l'affectation au moment de l'engagement
  rule_id      uuid not null references contribution_rules(id),
  montant      int  not null check (montant > 0),
  created_at   timestamptz not null default now(),         -- date et heure de l'engagement (§6.2)
  unique (event_id, teacher_id)
);

create table deductions (
  id              uuid primary key default gen_random_uuid(),
  contribution_id uuid not null unique references contributions(id),
  event_id        uuid not null references funeral_events(id),
  teacher_id      uuid not null references users(id),
  promotion_id    int  not null references promotions(id),
  montant         int  not null check (montant > 0),
  statut          deduction_status not null default 'en_attente',
  confirmed_by    uuid references users(id),
  confirmed_at    timestamptz,
  motif           text,
  updated_at      timestamptz not null default now()
);
create index on deductions(event_id, statut);
create index on contributions(event_id, promotion_id);

-- ---------------------------------------------------------------------
-- 5. Notifications, documents, journal d'audit (§8, §10, §13)
-- ---------------------------------------------------------------------
create table notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  type       text not null,
  titre      text not null,
  corps      text,
  event_id   uuid references funeral_events(id),
  lu         boolean not null default false,
  created_at timestamptz not null default now()
);
create index on notifications(user_id, lu, created_at desc);

create table documents (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references funeral_events(id),
  type         text not null,          -- rapport_global | engagements | prelevements | bilan_final
  portee       text not null,          -- etablissement | atelier | promotion
  workshop_id  int references workshops(id),
  promotion_id int references promotions(id),
  storage_path text,
  generated_by uuid not null references users(id),
  generated_at timestamptz not null default now()
);

create table audit_logs (
  id         bigint generated always as identity primary key,
  actor_id   uuid,
  action     text not null,
  entity     text not null,
  entity_id  text,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on audit_logs(created_at desc);

-- ---------------------------------------------------------------------
-- 6. Fonctions utilitaires
-- ---------------------------------------------------------------------
-- Rôle de l'utilisateur connecté, NULL si compte non actif (suspendu = aucun droit).
create function app_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from users where id = auth.uid() and status = 'actif'
$$;

create function my_promotion_id() returns int
language sql stable security definer set search_path = public as $$
  select promotion_id from teacher_assignments where teacher_id = auth.uid() and ended_at is null
$$;

create function ae_promotion_id() returns int
language sql stable security definer set search_path = public as $$
  select a.promotion_id from ae_assignments a
  join users u on u.id = a.user_id
  where a.user_id = auth.uid() and a.ended_at is null and u.status = 'actif' and u.role = 'ae'
$$;

create function require_role(variadic roles user_role[]) returns user_role
language plpgsql stable security definer set search_path = public as $$
declare r user_role := app_role();
begin
  if r is null or not (r = any(roles)) then
    raise exception 'Action non autorisée.' using errcode = '42501';
  end if;
  return r;
end $$;

create function log_audit(p_action text, p_entity text, p_entity_id text, p_details jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into audit_logs(actor_id, action, entity, entity_id, details)
  values (auth.uid(), p_action, p_entity, p_entity_id, coalesce(p_details,'{}'::jsonb))
$$;

create function today_bj() returns date language sql stable as $$
  select (now() at time zone 'Africa/Porto-Novo')::date
$$;

-- Immutabilité (minimums publiés, journal d'audit)
create function prevent_mutation() returns trigger language plpgsql as $$
begin
  raise exception 'La table % est en lecture seule (historique non modifiable).', tg_table_name;
end $$;
create trigger contribution_rules_immutable before update or delete on contribution_rules
  for each row execute function prevent_mutation();
create trigger audit_logs_immutable before update or delete on audit_logs
  for each row execute function prevent_mutation();

-- ---------------------------------------------------------------------
-- 7. Inscription autonome (§3.1) : un compte créé dans auth.users produit
--    TOUJOURS un enseignant « en attente ». Le rôle n'est jamais lu depuis le client.
-- ---------------------------------------------------------------------
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_promo int   := nullif(meta->>'promotion_id','')::int;
  v_cat   smallint;
begin
  insert into users (id, email, nom, prenom, telephone, whatsapp)
  values (new.id, new.email,
          upper(trim(coalesce(meta->>'nom',''))),
          trim(coalesce(meta->>'prenom','')),
          nullif(trim(meta->>'telephone'),''),
          nullif(trim(meta->>'whatsapp'),''));

  if v_promo is not null then
    select w.category_id into v_cat
      from promotions p join workshops w on w.id = p.workshop_id where p.id = v_promo;
    if v_cat is null then raise exception 'Promotion inconnue.'; end if;
    insert into teachers (user_id, category_id) values (new.id, v_cat);
    insert into teacher_assignments (teacher_id, promotion_id, changed_by) values (new.id, v_promo, new.id);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Un utilisateur ne peut jamais modifier son propre rôle, statut ou email.
create function guard_user_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  -- auth.uid() est NULL pour le SQL Editor / service role (amorçage du 1er admin)
  if auth.uid() is not null and app_role() is distinct from 'admin' then
    if new.role <> old.role or new.status <> old.status or new.email <> old.email or new.id <> old.id then
      raise exception 'Modification de rôle ou de statut réservée à l''administration.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger users_guard before update on users for each row execute function guard_user_update();

-- ---------------------------------------------------------------------
-- 8. Engagement : règles appliquées par la base (§6.2)
-- ---------------------------------------------------------------------
create function contributions_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_event funeral_events;
  v_promo int;
  v_rule  contribution_rules;
begin
  select * into v_event from funeral_events where id = new.event_id;
  if not found or v_event.statut <> 'cotisations_en_cours' then
    raise exception 'Les engagements ne sont pas ouverts pour cet événement.';
  end if;
  if today_bj() > v_event.date_limite then
    raise exception 'La date limite de cotisation est dépassée.';
  end if;

  select promotion_id into v_promo from teacher_assignments
   where teacher_id = new.teacher_id and ended_at is null;
  if v_promo is null then raise exception 'Aucune affectation active pour cet enseignant.'; end if;

  select * into v_rule from contribution_rules
   where event_id = new.event_id and promotion_id = v_promo
   order by version desc limit 1;
  if not found then
    raise exception 'Le montant minimum de votre promotion n''est pas encore publié.';
  end if;
  if new.montant < v_rule.montant_minimum then
    raise exception 'Le montant doit être supérieur ou égal au minimum (% FCFA).', v_rule.montant_minimum;
  end if;

  new.promotion_id := v_promo;
  new.rule_id      := v_rule.id;
  return new;
end $$;
create trigger contributions_bi before insert on contributions
  for each row execute function contributions_before_insert();

-- Après engagement : ligne de prélèvement « en attente » + notification + audit.
create function contributions_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into deductions (contribution_id, event_id, teacher_id, promotion_id, montant)
  values (new.id, new.event_id, new.teacher_id, new.promotion_id, new.montant);

  insert into notifications (user_id, type, titre, corps, event_id)
  values (new.teacher_id, 'engagement_valide', 'Engagement enregistré',
          'Votre engagement de ' || new.montant || ' FCFA a bien été enregistré.', new.event_id);

  insert into audit_logs (actor_id, action, entity, entity_id, details)
  values (new.teacher_id, 'engagement_enregistre', 'contribution', new.id::text,
          jsonb_build_object('event_id', new.event_id, 'montant', new.montant));
  return new;
end $$;
create trigger contributions_ai after insert on contributions
  for each row execute function contributions_after_insert();

-- ---------------------------------------------------------------------
-- 9. RPC — Administration (§3.2, §3.3)
-- ---------------------------------------------------------------------
create function admin_set_account_status(p_user uuid, p_status account_status, p_motif text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_role('admin');
  if p_user = auth.uid() then raise exception 'Vous ne pouvez pas modifier votre propre statut.'; end if;
  update users set status = p_status, status_reason = p_motif where id = p_user;
  perform log_audit('statut_compte_modifie', 'user', p_user::text,
                    jsonb_build_object('statut', p_status, 'motif', p_motif));
end $$;

create function admin_assign_ae(p_user uuid, p_promotion int)
returns void language plpgsql security definer set search_path = public as $$
declare v_old uuid;
begin
  perform require_role('admin');
  if not exists (select 1 from users where id = p_user and status = 'actif' and role in ('enseignant','ae')) then
    raise exception 'Le compte doit être un enseignant actif.';
  end if;
  if not exists (select 1 from teacher_assignments where teacher_id = p_user and ended_at is null) then
    raise exception 'Cet utilisateur n''est pas un enseignant affecté.';
  end if;

  -- remplacement éventuel de l'AE actuel de cette promotion
  select user_id into v_old from ae_assignments where promotion_id = p_promotion and ended_at is null;
  if v_old is not null and v_old <> p_user then
    update ae_assignments set ended_at = now() where user_id = v_old and ended_at is null;
    update users set role = 'enseignant' where id = v_old;
  end if;
  -- l'enseignant quitte son éventuelle ancienne promotion d'AE
  update ae_assignments set ended_at = now() where user_id = p_user and ended_at is null;

  insert into ae_assignments (user_id, promotion_id, assigned_by) values (p_user, p_promotion, auth.uid());
  update users set role = 'ae' where id = p_user;
  perform log_audit('ae_attribue', 'user', p_user::text,
                    jsonb_build_object('promotion_id', p_promotion, 'remplace', v_old));
end $$;

create function admin_remove_ae(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_role('admin');
  update ae_assignments set ended_at = now() where user_id = p_user and ended_at is null;
  update users set role = 'enseignant' where id = p_user and role = 'ae';
  perform log_audit('ae_retire', 'user', p_user::text);
end $$;

-- Rôles sensibles (admin, direction, comptable) : jamais choisis à l'inscription.
create function admin_set_sensitive_role(p_user uuid, p_role user_role)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_role('admin');
  if p_role = 'ae' then raise exception 'Le rôle AE s''attribue via l''affectation à une promotion.'; end if;
  if p_user = auth.uid() then raise exception 'Vous ne pouvez pas modifier votre propre rôle.'; end if;
  update ae_assignments set ended_at = now() where user_id = p_user and ended_at is null;
  update users set role = p_role where id = p_user;
  perform log_audit('role_modifie', 'user', p_user::text, jsonb_build_object('role', p_role));
end $$;

create function admin_change_assignment(p_teacher uuid, p_promotion int, p_motif text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform require_role('admin');
  if exists (select 1 from ae_assignments where user_id = p_teacher and ended_at is null) then
    raise exception 'Retirez d''abord le rôle AE de cet enseignant.';
  end if;
  update teacher_assignments set ended_at = now() where teacher_id = p_teacher and ended_at is null;
  insert into teacher_assignments (teacher_id, promotion_id, changed_by) values (p_teacher, p_promotion, auth.uid());
  perform log_audit('affectation_modifiee', 'user', p_teacher::text,
                    jsonb_build_object('promotion_id', p_promotion, 'motif', p_motif));
end $$;

-- ---------------------------------------------------------------------
-- 10. RPC — Cycle de vie des événements (§4.3)
-- ---------------------------------------------------------------------
create function change_event_status(p_event uuid, p_new event_status)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_event funeral_events;
  v_all   event_status[] := enum_range(null::event_status);
  v_role  user_role;
begin
  v_role := require_role('admin','direction','comptable');
  select * into v_event from funeral_events where id = p_event for update;
  if not found then raise exception 'Événement introuvable.'; end if;

  if array_position(v_all, p_new) <> array_position(v_all, v_event.statut) + 1 then
    raise exception 'Transition de statut non autorisée (% -> %).', v_event.statut, p_new;
  end if;
  -- le comptable ne gère que la phase de prélèvement
  if v_role = 'comptable' and p_new not in ('prelevements_en_cours','prelevements_termines') then
    raise exception 'Action non autorisée.' using errcode = '42501';
  end if;
  if p_new = 'cotisations_en_cours' and v_event.date_limite < today_bj() then
    raise exception 'La date limite est déjà dépassée.';
  end if;

  update funeral_events set statut = p_new where id = p_event;
  perform log_audit('evenement_statut', 'funeral_event', p_event::text,
                    jsonb_build_object('de', v_event.statut, 'vers', p_new));

  if p_new = 'cotisations_en_cours' then
    insert into notifications (user_id, type, titre, corps, event_id)
    select u.id, 'nouvel_evenement', 'Nouvel événement',
           v_event.nature || ' — ' || v_event.beneficiaire_prenom || ' ' || v_event.beneficiaire_nom ||
           '. Date limite : ' || to_char(v_event.date_limite, 'DD/MM/YYYY'), p_event
    from users u where u.status = 'actif' and u.role in ('enseignant','ae');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 11. RPC — Montant minimum par l'AE (§5)
-- ---------------------------------------------------------------------
create function publish_minimum(p_event uuid, p_montant int)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_promo int; v_id uuid; v_event funeral_events;
begin
  perform require_role('ae');
  v_promo := ae_promotion_id();
  if v_promo is null then raise exception 'Aucune promotion ne vous est affectée.'; end if;
  select * into v_event from funeral_events where id = p_event;
  if not found or v_event.statut <> 'cotisations_en_cours' then
    raise exception 'Les cotisations ne sont pas ouvertes pour cet événement.';
  end if;
  if exists (select 1 from contribution_rules where event_id = p_event and promotion_id = v_promo) then
    raise exception 'Le montant est déjà publié et verrouillé pour cet événement.';
  end if;

  insert into contribution_rules (event_id, promotion_id, montant_minimum, published_by)
  values (p_event, v_promo, p_montant, auth.uid()) returning id into v_id;

  insert into notifications (user_id, type, titre, corps, event_id)
  select ta.teacher_id, 'minimum_publie', 'Montant minimum publié',
         'Le minimum de votre promotion est de ' || p_montant || ' FCFA.', p_event
  from teacher_assignments ta join users u on u.id = ta.teacher_id
  where ta.ended_at is null and ta.promotion_id = v_promo and u.status = 'actif';

  perform log_audit('minimum_publie', 'contribution_rule', v_id::text,
                    jsonb_build_object('event_id', p_event, 'promotion_id', v_promo, 'montant', p_montant));
  return v_id;
end $$;

-- Correction exceptionnelle : nouvelle version, décision initiale conservée (§5.2)
create function correct_minimum(p_event uuid, p_promotion int, p_montant int, p_motif text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_ver int; v_id uuid;
begin
  perform require_role('admin','direction');
  if coalesce(length(trim(p_motif)),0) < 5 then raise exception 'Un motif est obligatoire.'; end if;
  select max(version) into v_ver from contribution_rules where event_id = p_event and promotion_id = p_promotion;
  if v_ver is null then raise exception 'Aucun minimum publié à corriger.'; end if;

  insert into contribution_rules (event_id, promotion_id, montant_minimum, version, published_by, correction_motif, authorized_by)
  values (p_event, p_promotion, p_montant, v_ver + 1, auth.uid(), trim(p_motif), auth.uid())
  returning id into v_id;
  perform log_audit('minimum_corrige', 'contribution_rule', v_id::text,
                    jsonb_build_object('event_id', p_event, 'promotion_id', p_promotion, 'montant', p_montant, 'motif', p_motif));
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- 12. RPC — Prélèvements (§7.3)
-- ---------------------------------------------------------------------
create function set_deduction_status(p_deduction uuid, p_statut deduction_status, p_motif text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_role user_role; v_d deductions; v_event_status event_status;
begin
  v_role := require_role('comptable','admin','direction');
  select * into v_d from deductions where id = p_deduction for update;
  if not found then raise exception 'Prélèvement introuvable.'; end if;
  select statut into v_event_status from funeral_events where id = v_d.event_id;
  if v_event_status <> 'prelevements_en_cours' then
    raise exception 'Les prélèvements ne sont pas ouverts pour cet événement.';
  end if;

  -- Cochage normal : en attente / non prélevé -> prélevé ou non prélevé (comptable)
  if v_role = 'comptable' and v_d.statut in ('en_attente','non_preleve') and p_statut in ('preleve','non_preleve') then
    null;
  -- Toute autre modification est une CORRECTION : admin/direction + motif obligatoire
  elsif v_role in ('admin','direction') and p_statut in ('en_attente','non_preleve','annule','corrige','preleve') then
    if coalesce(length(trim(p_motif)),0) < 5 then raise exception 'Un motif est obligatoire pour une correction.'; end if;
  else
    raise exception 'Correction réservée aux personnes autorisées.' using errcode = '42501';
  end if;

  update deductions
     set statut = p_statut, motif = p_motif, updated_at = now(),
         confirmed_by = case when p_statut = 'preleve' then auth.uid() else confirmed_by end,
         confirmed_at = case when p_statut = 'preleve' then now() else confirmed_at end
   where id = p_deduction;

  perform log_audit('prelevement_' || p_statut, 'deduction', p_deduction::text,
                    jsonb_build_object('event_id', v_d.event_id, 'teacher_id', v_d.teacher_id,
                                       'montant', v_d.montant, 'ancien_statut', v_d.statut, 'motif', p_motif));

  if p_statut = 'preleve' then
    insert into notifications (user_id, type, titre, corps, event_id)
    values (v_d.teacher_id, 'prelevement_confirme', 'Prélèvement confirmé',
            'Un prélèvement de ' || v_d.montant || ' FCFA a été confirmé sur votre salaire.', v_d.event_id);
  end if;
end $$;

-- Correction exceptionnelle d'un engagement (§6.2) — autorisée, justifiée, tracée
create function correct_contribution(p_contribution uuid, p_new_amount int, p_motif text)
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
                    jsonb_build_object('ancien', v_c.montant, 'nouveau', p_new_amount, 'motif', p_motif));
end $$;

-- ---------------------------------------------------------------------
-- 13. Vues de calcul (§7.4) — security_invoker : la RLS s'applique à l'appelant
-- ---------------------------------------------------------------------
create view v_event_promotion_totals with (security_invoker = true) as
select  d.event_id,
        d.promotion_id,
        count(*)                                                        as nb_engagements,
        sum(d.montant) filter (where d.statut <> 'annule')              as total_engage,
        sum(d.montant) filter (where d.statut in ('preleve','corrige')) as total_preleve,
        coalesce(sum(d.montant) filter (where d.statut <> 'annule'),0)
          - coalesce(sum(d.montant) filter (where d.statut in ('preleve','corrige')),0) as reste_a_prelever
from deductions d
group by d.event_id, d.promotion_id;

-- ---------------------------------------------------------------------
-- 14. Row Level Security (§13)
-- ---------------------------------------------------------------------
alter table categories          enable row level security;
alter table workshops           enable row level security;
alter table promotions          enable row level security;
alter table users               enable row level security;
alter table teachers            enable row level security;
alter table teacher_assignments enable row level security;
alter table ae_assignments      enable row level security;
alter table funeral_events      enable row level security;
alter table contribution_rules  enable row level security;
alter table contributions       enable row level security;
alter table deductions          enable row level security;
alter table notifications       enable row level security;
alter table documents           enable row level security;
alter table audit_logs          enable row level security;

-- Structure : lisible par tous (le formulaire d'inscription en a besoin), modifiable par l'admin
create policy structure_read_categories on categories for select using (true);
create policy structure_read_workshops  on workshops  for select using (true);
create policy structure_read_promotions on promotions for select using (true);
create policy admin_write_workshops  on workshops  for all using (app_role() = 'admin') with check (app_role() = 'admin');
create policy admin_write_promotions on promotions for all using (app_role() = 'admin') with check (app_role() = 'admin');

-- users : soi-même ; admin/direction/comptable : tous ; AE : sa promotion
create policy users_self        on users for select using (id = auth.uid());
create policy users_staff       on users for select using (app_role() in ('admin','direction','comptable'));
create policy users_ae_scope    on users for select using (
  exists (select 1 from teacher_assignments ta
          where ta.teacher_id = users.id and ta.ended_at is null and ta.promotion_id = ae_promotion_id()));
create policy users_update_self  on users for update using (id = auth.uid()) with check (id = auth.uid());
create policy users_update_admin on users for update using (app_role() = 'admin') with check (app_role() = 'admin');

create policy teachers_self  on teachers for select using (user_id = auth.uid());
create policy teachers_staff on teachers for select using (app_role() in ('admin','direction','comptable'));

create policy ta_self  on teacher_assignments for select using (teacher_id = auth.uid());
create policy ta_staff on teacher_assignments for select using (app_role() in ('admin','direction','comptable'));
create policy ta_ae    on teacher_assignments for select using (promotion_id = ae_promotion_id());

create policy ae_self  on ae_assignments for select using (user_id = auth.uid());
create policy ae_staff on ae_assignments for select using (app_role() in ('admin','direction','comptable'));

-- Événements : brouillons réservés au personnel ; le reste visible par tout compte actif
create policy events_staff on funeral_events for select using (app_role() in ('admin','direction','comptable'));
create policy events_users on funeral_events for select using (app_role() is not null and statut <> 'brouillon');
create policy events_insert on funeral_events for insert
  with check (app_role() in ('admin','direction') and statut = 'brouillon' and created_by = auth.uid());
create policy events_update_draft on funeral_events for update
  using (app_role() in ('admin','direction') and statut = 'brouillon')
  with check (statut = 'brouillon');   -- les changements de statut passent par change_event_status()

-- Minimums : personnel, AE de la promotion, enseignants de la promotion (lecture seule)
create policy rules_staff on contribution_rules for select using (app_role() in ('admin','direction','comptable'));
create policy rules_ae    on contribution_rules for select using (promotion_id = ae_promotion_id());
create policy rules_mine  on contribution_rules for select using (promotion_id = my_promotion_id());

-- Engagements : soi-même, personnel, AE de la promotion. Création : soi-même uniquement.
create policy contrib_self  on contributions for select using (teacher_id = auth.uid());
create policy contrib_staff on contributions for select using (app_role() in ('admin','direction','comptable'));
create policy contrib_ae    on contributions for select using (promotion_id = ae_promotion_id());
create policy contrib_insert on contributions for insert
  with check (app_role() in ('enseignant','ae') and teacher_id = auth.uid());

-- Prélèvements : lecture seule (écriture via set_deduction_status)
create policy ded_self  on deductions for select using (teacher_id = auth.uid());
create policy ded_staff on deductions for select using (app_role() in ('admin','direction','comptable'));

create policy notif_self   on notifications for select using (user_id = auth.uid());
create policy notif_update on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy docs_staff  on documents for select using (app_role() in ('admin','direction','comptable'));
create policy docs_insert on documents for insert
  with check (app_role() in ('admin','direction','comptable') and generated_by = auth.uid());

create policy audit_read on audit_logs for select using (app_role() in ('admin','direction'));

-- ---------------------------------------------------------------------
-- 15. Droits d'exécution : aucune fonction exposée à anon
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

grant execute on function
  app_role(), my_promotion_id(), ae_promotion_id(), today_bj(),
  admin_set_account_status(uuid, account_status, text),
  admin_assign_ae(uuid, int),
  admin_remove_ae(uuid),
  admin_set_sensitive_role(uuid, user_role),
  admin_change_assignment(uuid, int, text),
  change_event_status(uuid, event_status),
  publish_minimum(uuid, int),
  correct_minimum(uuid, int, int, text),
  set_deduction_status(uuid, deduction_status, text),
  correct_contribution(uuid, int, text)
to authenticated;

-- Les fonctions d'aide utilisées dans les politiques RLS doivent aussi être exécutables par anon
-- uniquement si une politique anon les appelle : ce n'est pas le cas (structure = using (true)).
