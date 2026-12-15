-- DAV-AMEN : rendre les catégories, ateliers et promotions lisibles
-- depuis le formulaire public d'inscription.
-- Les politiques RLS USING (true) ne remplacent PAS les privilèges SQL GRANT.

-- Réparer les données de référence de façon idempotente, au cas où une
-- installation aurait été interrompue après la création des tables.
insert into public.categories (id, code, libelle) values
  (1, 'general', 'Enseignement général'),
  (2, 'technique', 'Enseignement technique')
on conflict (id) do update
set code = excluded.code, libelle = excluded.libelle;

insert into public.workshops (category_id, numero, nom) values
  (1,1,'Français'), (1,2,'Mathématiques'), (1,3,'Histoire-Géographie'),
  (1,4,'PCT'), (1,5,'EPS'), (1,6,'Anglais'), (1,7,'SVT'), (1,8,'Philosophie'),
  (2,1,'HR'), (2,2,'MMV'), (2,3,'IMI'), (2,4,'F4'), (2,5,'F3'), (2,6,'DWM')
on conflict (category_id, numero) do nothing;

insert into public.promotions (workshop_id, niveau)
select w.id, levels.niveau::public.promotion_level
from public.workshops w
cross join (values ('seconde'), ('premiere'), ('terminale')) as levels(niveau)
where not exists (
  select 1 from public.promotions p
  where p.workshop_id = w.id and p.niveau = levels.niveau::public.promotion_level
);

-- Accès en lecture pour visiteurs non connectés et utilisateurs connectés.
grant select on public.categories, public.workshops, public.promotions to anon, authenticated;

-- Les administrateurs peuvent gérer les ateliers/promotions via les actions
-- serveur ; les politiques RLS existantes limitent ces écritures à admin.
grant insert, update, delete on public.workshops, public.promotions to authenticated;
grant usage, select on sequence public.workshops_id_seq, public.promotions_id_seq to authenticated;
