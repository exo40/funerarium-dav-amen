-- Envoi des notifications par e-mail via Brevo (API transactionnelle).
-- Optionnel : sans clé Brevo enregistrée (voir README, section « E-mails »), rien n'est envoyé et rien ne casse.
-- La clé n'est jamais dans le code ni dans le dépôt : elle est conservée dans le coffre de Supabase (Vault).

-- Activation de pg_net (envoi HTTP depuis la base). Si elle est déjà active ou refusée, le script continue.
do $$ begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net : % (à activer dans Database > Extensions si besoin)', sqlerrm;
end $$;

-- Réglages non secrets (expéditeur, adresse du site). Aucun accès depuis l'application ou les navigateurs.
create table if not exists app_settings (key text primary key, value text not null);
alter table app_settings enable row level security;
revoke all on app_settings from anon, authenticated;

create or replace function html_escape(t text) returns text language sql immutable as $$
  select replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;')
$$;

create or replace function send_notification_email() returns trigger
language plpgsql security definer set search_path = public, vault, net, extensions as $$
declare
  v_key text; v_from text; v_name text; v_site text; v_to text; v_prenom text; v_html text;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
  select value into v_from from app_settings where key = 'email_expediteur';
  if v_key is null or v_from is null then return new; end if;            -- non configuré : on ne fait rien
  select value into v_name from app_settings where key = 'email_nom';
  select value into v_site from app_settings where key = 'site_url';
  select email, prenom into v_to, v_prenom from users where id = new.user_id and status = 'actif';
  if v_to is null then return new; end if;

  v_html := $h$<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e6e8e0;border-radius:12px;overflow:hidden">
<div style="background:#073e1e;color:#ffffff;padding:16px 20px;font-size:18px;font-weight:bold">FUNÉRARIUM DAV-AMEN</div>
<div style="padding:20px;color:#143021;line-height:1.5"><p>Bonjour $h$ || html_escape(v_prenom) || $h$,</p>
<p style="font-weight:bold;font-size:16px">$h$ || html_escape(new.titre) || $h$</p><p>$h$ || html_escape(new.corps) || $h$</p>$h$
    || case when v_site is not null then $h$<p><a href="$h$ || html_escape(v_site) || $h$" style="display:inline-block;background:#f5c400;color:#052d16;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Ouvrir la plateforme</a></p>$h$ else '' end
    || $h$</div></div>$h$;

  perform net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', v_key, 'content-type', 'application/json', 'accept', 'application/json'),
    body := jsonb_build_object(
      'sender', jsonb_build_object('name', coalesce(v_name, 'FUNÉRARIUM DAV-AMEN'), 'email', v_from),
      'to', jsonb_build_array(jsonb_build_object('email', v_to)),
      'subject', new.titre,
      'htmlContent', v_html)
  );
  return new;
exception when others then
  return new;   -- un problème d'e-mail ne doit jamais bloquer l'opération qui a créé la notification
end $$;

revoke execute on function send_notification_email() from public, anon, authenticated;
revoke execute on function html_escape(text) from public, anon, authenticated;

drop trigger if exists notifications_email on notifications;
create trigger notifications_email after insert on notifications
  for each row execute function send_notification_email();
