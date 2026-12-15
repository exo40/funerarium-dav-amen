# FUNÉRARIUM DAV-AMEN

Plateforme de solidarité et de gestion des cotisations funéraires des enseignants (cahier des charges v1.1).
Next.js 15 · TypeScript · Tailwind · Supabase (Postgres, Auth, Storage) · pdf-lib · hébergement Vercel.
Aucun paiement en ligne : un engagement n'est pas un paiement, le comptable confirme les retenues faites sur salaire.

## 1. Base de données (Supabase)
1. Créer un projet sur supabase.com.
2. *SQL Editor* : exécuter, **dans l'ordre et en entier**, `supabase/migrations/0001_schema.sql`, `0002_login_audit.sql`, `0003_corrections_audit.sql`, `0004_performance.sql`, `0005_profils_et_journal.sql` (et `0006_emails_brevo.sql` si vous voulez les e-mails de notification). Vérifier : `select count(*) from workshops;` doit donner 14.
3. *Authentication → Providers → Email* : désactiver « Confirm email » (l'administration vérifie déjà chaque inscription) ou brancher un SMTP (Brevo, Resend…). Sans cela, la limite d'envoi intégrée bloque les inscriptions.
4. *Authentication → URL Configuration* : *Site URL* = l'adresse publique du site (jamais `localhost`) ; ajouter `https://votre-site/**` et `http://localhost:3000/**` dans *Redirect URLs*.
   *Authentication → Emails → Templates* : remplacer le lien des deux modèles ci-dessous (le lien fonctionne alors depuis Gmail, un téléphone ou tout autre appareil) :
   - *Confirm signup* : `<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirmer mon adresse email</a></p>`
   - *Reset password* : `<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">Choisir un nouveau mot de passe</a></p>`
5. *Project Settings → API* : noter l'URL du projet et la clé `anon` / `publishable`.

## 2. Test en local
```bash
cp .env.example .env.local        # renseigner les valeurs
npm install
npm run dev                       # ou : npm run build && npm start
```
Tests des règles métier (projet de TEST uniquement) : exécuter `supabase/tests/regles_metier.sql` (tout est annulé en fin de script).

## 3. Mise en ligne (Vercel ou Cloudflare)
Les variables `NEXT_PUBLIC_*` sont figées au moment de la construction du site : les définir **avant** de lancer la construction, puis reconstruire après tout changement.

1. Pousser le dossier sur GitHub, puis *Vercel → Add New Project → Import*.
2. *Environment Variables* : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (ou `..._PUBLISHABLE_KEY`), `NEXT_PUBLIC_SITE_URL` (https://…), `NEXT_PUBLIC_IDLE_MINUTES` (20).
3. *Deploy*. Si le build échoue, lire l'erreur affichée (souvent un typage) et la corriger : `npm run typecheck` la reproduit en local.
4. Revenir dans Supabase et saisir l'URL définitive (étape 1.4).

## 4. Premier administrateur
S'inscrire via `/inscription`, puis dans le SQL Editor :
```sql
update users set role = 'admin', status = 'actif' where email = 'votre.email@exemple.com';
```
Ensuite, tout se fait depuis l'application : activer les comptes, affecter les AE (promotion = celle de l'enseignant), attribuer comptable et direction (*Rôles sensibles*), créer les événements.

## 5. Avant l'ouverture aux 400 enseignants
- Supprimer les comptes et événements de test (SQL Editor ou *Authentication → Users*).
- La direction et le comptable valident les modalités de retenue sur salaire et les règles d'accès aux données (§19 du cahier des charges).
- Sauvegardes : vérifier ce que comprend votre offre Supabase et prévoir un export régulier de la base.
- Une offre gratuite Supabase peut mettre un projet en pause après une période d'inactivité : vérifier la politique en vigueur avant un événement.
- Lancer `npm audit` et garder Next.js à jour.

## Test de non-régression
`npm test` vérifie la protection des pages (visiteur, connecté, inactivité, reconnexion, robots.txt).

## 6. E-mails avec Brevo
Compte gratuit : 300 e-mails par jour au total (e-mails d'authentification + notifications). Un événement qui prévient 400 enseignants dépasse ce plafond : les notifications restent toujours visibles dans l'application, seuls les e-mails au-delà du plafond ne partent pas. Un forfait payant Brevo lève cette limite.

**A. E-mails de confirmation et de mot de passe oublié (réglage Supabase)**
1. Brevo → *Senders, Domains & IPs* → *Senders* : ajouter l'adresse d'expéditeur et la confirmer par le lien reçu. (Une adresse Gmail fonctionne mais peut arriver en courrier indésirable ; un domaine à vous est préférable.)
2. Brevo → *SMTP & API* → onglet *SMTP* : noter le serveur `smtp-relay.brevo.com`, le port `587` et l'identifiant ; cliquer *Generate a new SMTP key* (c'est le mot de passe).
3. Supabase → *Authentication → Emails → SMTP Settings* : activer *Custom SMTP* ; expéditeur = l'adresse confirmée ; hôte, port, identifiant et mot de passe = ceux de Brevo. Enregistrer.
4. Supabase → *Authentication → Rate Limits* : relever, si besoin, le nombre d'e-mails par heure.

**B. Notifications par e-mail (script `0006`)**
1. Brevo → *SMTP & API* → onglet *API Keys* : créer une clé (elle commence par `xkeysib-`).
2. Supabase → *SQL Editor* : exécuter `0006_emails_brevo.sql`, puis ces deux commandes (avec vos valeurs ; ne jamais les enregistrer dans le dépôt) :
```sql
select vault.create_secret('xkeysib-VOTRE_CLE', 'brevo_api_key', 'Clé API Brevo');
insert into app_settings (key, value) values
  ('email_expediteur', 'adresse.confirmee@exemple.com'),
  ('email_nom', 'FUNÉRARIUM DAV-AMEN'),
  ('site_url', 'https://funerarium-dav-amen.voyageo-exo.workers.dev')
on conflict (key) do update set value = excluded.value;
```
3. Test : `insert into notifications (user_id, type, titre, corps) select id, 'test', 'Test d''envoi', 'Ceci est un test.' from users where email = 'votre.email@exemple.com';` puis regarder votre boîte (et les courriers indésirables). Pour voir la réponse de Brevo : `select status_code, content from net._http_response order by id desc limit 5;` (201 = accepté).
