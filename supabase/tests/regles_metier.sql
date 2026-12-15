-- Tests des règles métier (cahier des charges §16/§18).
-- À exécuter dans le SQL Editor d'un projet de TEST après 0001-0003. Tout est annulé (rollback) à la fin.
-- Une ligne « ÉCHEC : … » = test en échec. Si le script va jusqu'au bout : « TOUS LES TESTS PASSENT ».
begin;

create function _postgres() returns void language plpgsql as $$ begin reset role; perform set_config('request.jwt.claims','',true); end $$;
create function _as(u uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true); execute 'set local role authenticated'; end $$;
create function _fail(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK    : % (refusé : %)', label, sqlerrm; return; end;
  raise exception 'ÉCHEC : % (aurait dû être refusé)', label;
end $$;
create function _ok(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise exception 'ÉCHEC : % (%)', label, sqlerrm; end;
  raise notice 'OK    : %', label;
end $$;
create function _count(q text, n int, label text) returns void language plpgsql as $$
declare c int;
begin execute q into c; if c <> n then raise exception 'ÉCHEC : % (attendu %, obtenu %)', label, n, c; end if; raise notice 'OK    : %', label; end $$;
grant execute on function _postgres(), _as(uuid), _fail(text,text), _ok(text,text), _count(text,int,text) to public;

-- Fixtures (en tant que propriétaire)
select set_config('t.dwm_t', (select p.id::text from promotions p join workshops w on w.id=p.workshop_id where w.nom='DWM' and p.niveau='terminale'), false);
select set_config('t.dwm_s', (select p.id::text from promotions p join workshops w on w.id=p.workshop_id where w.nom='DWM' and p.niveau='seconde'), false);
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','admin@t.test','{"nom":"ADMIN","prenom":"A"}'),
 ('00000000-0000-0000-0000-0000000000a2','ae@t.test',   jsonb_build_object('nom','AE','prenom','X','promotion_id',current_setting('t.dwm_t')::int)),
 ('00000000-0000-0000-0000-0000000000a3','prof@t.test', jsonb_build_object('nom','PROF','prenom','X','promotion_id',current_setting('t.dwm_t')::int)),
 ('00000000-0000-0000-0000-0000000000a4','prof2@t.test',jsonb_build_object('nom','PROFDEUX','prenom','X','promotion_id',current_setting('t.dwm_t')::int)),
 ('00000000-0000-0000-0000-0000000000a5','autre@t.test',jsonb_build_object('nom','AUTRE','prenom','X','promotion_id',current_setting('t.dwm_s')::int)),
 ('00000000-0000-0000-0000-0000000000a6','compta@t.test','{"nom":"COMPTA","prenom":"A"}');
update users set status='actif';
update users set role='admin'     where id='00000000-0000-0000-0000-0000000000a1';
update users set role='comptable' where id='00000000-0000-0000-0000-0000000000a6';
insert into funeral_events (id,beneficiaire_nom,beneficiaire_prenom,nature,lien_familial,date_deces,date_lancement,date_limite,statut,created_by)
 values ('00000000-0000-0000-0000-0000000000e1','TEST','Jean','Décès','pere',current_date,current_date,current_date+10,'cotisations_en_cours','00000000-0000-0000-0000-0000000000a1');

-- Inscription : jamais de rôle privilégié
select _count($$select count(*) from users where role <> 'enseignant' and id in ('00000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-0000000000a3')$$, 0, 'inscription = enseignant');

-- Attribution des AE (admin seul, promotion cohérente)
select _as('00000000-0000-0000-0000-0000000000a3');
select _fail($$select admin_assign_ae('00000000-0000-0000-0000-0000000000a3', current_setting('t.dwm_t')::int)$$, 'un enseignant ne peut pas s''auto-désigner AE');
select _fail($$update users set role='admin' where id='00000000-0000-0000-0000-0000000000a3'$$, 'un enseignant ne peut pas changer son rôle');
select _fail($$select publish_minimum('00000000-0000-0000-0000-0000000000e1', 2000)$$, 'un non-AE ne publie pas de minimum');
select _as('00000000-0000-0000-0000-0000000000a1');
select _fail($$select admin_assign_ae('00000000-0000-0000-0000-0000000000a5', current_setting('t.dwm_t')::int)$$, 'AE hors de sa promotion refusé (CQ-02)');
select _ok($$select admin_assign_ae('00000000-0000-0000-0000-0000000000a2', current_setting('t.dwm_t')::int)$$, 'admin affecte un AE');

-- Minimum : publication, verrouillage, immutabilité
select _as('00000000-0000-0000-0000-0000000000a2');
select _ok($$select publish_minimum('00000000-0000-0000-0000-0000000000e1', 2000)$$, 'AE publie le minimum');
select _fail($$select publish_minimum('00000000-0000-0000-0000-0000000000e1', 1000)$$, 'minimum déjà verrouillé');
select _postgres();
select _fail($$update contribution_rules set montant_minimum = 1$$, 'minimum publié immuable');

-- Engagements
select _as('00000000-0000-0000-0000-0000000000a3');
select _fail($$insert into contributions(event_id,teacher_id,montant) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000a3',1500)$$, 'montant < minimum refusé');
select _ok($$insert into contributions(event_id,teacher_id,montant) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000a3',2500)$$, 'montant > minimum accepté');
select _fail($$insert into contributions(event_id,teacher_id,montant) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000a3',3000)$$, 'second engagement refusé');
select _as('00000000-0000-0000-0000-0000000000a5');
select _fail($$insert into contributions(event_id,teacher_id,montant) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000a5',2000)$$, 'minimum de ma promotion non publié');
select _as('00000000-0000-0000-0000-0000000000a4');
select _count($$select count(*) from contributions$$, 0, 'un enseignant ne voit pas les engagements des autres');
select _count($$select count(*) from audit_logs$$, 0, 'un enseignant ne lit pas le journal d''audit');

-- Cycle de vie et prélèvements
select _as('00000000-0000-0000-0000-0000000000a6');
select _fail($$select set_deduction_status((select id from deductions limit 1), 'preleve')$$, 'prélèvement impossible avant l''ouverture');
select _as('00000000-0000-0000-0000-0000000000a1');
select _fail($$select change_event_status('00000000-0000-0000-0000-0000000000e1','archive')$$, 'saut de statut refusé');
select _ok($$select change_event_status('00000000-0000-0000-0000-0000000000e1','engagements_clotures')$$, 'clôture des engagements');
select _ok($$select change_event_status('00000000-0000-0000-0000-0000000000e1','prelevements_en_cours')$$, 'ouverture des prélèvements');
select _as('00000000-0000-0000-0000-0000000000a6');
select _ok($$select set_deduction_status((select id from deductions limit 1), 'preleve')$$, 'comptable confirme un prélèvement');
select _fail($$select set_deduction_status((select id from deductions limit 1), 'en_attente')$$, 'annulation = correction réservée admin/direction');

-- Compte suspendu = aucun droit
select _as('00000000-0000-0000-0000-0000000000a1');
select _ok($$select admin_set_account_status('00000000-0000-0000-0000-0000000000a4','suspendu','test')$$, 'suspension d''un compte');
select _as('00000000-0000-0000-0000-0000000000a4');
select _count($$select count(*) from funeral_events$$, 0, 'compte suspendu ne voit plus les événements');

select _postgres();
select 'TOUS LES TESTS PASSENT' as resultat;
rollback;
