-- Journalisation des connexions / déconnexions (§3.4) — jamais de mot de passe.
create or replace function log_session_event(p_action text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_action not in ('connexion','deconnexion','expiration_session') then
    raise exception 'Action inconnue.';
  end if;
  if auth.uid() is not null then
    insert into audit_logs(actor_id, action, entity, entity_id)
    values (auth.uid(), p_action, 'session', auth.uid()::text);
  end if;
end $$;
revoke execute on function log_session_event(text) from public, anon;
grant  execute on function log_session_event(text) to authenticated;
