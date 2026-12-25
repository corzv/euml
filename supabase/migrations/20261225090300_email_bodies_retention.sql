-- La copia de los correos que ve el panel se borra a los 90 días; el registro de envío (a quién, tipo, estado) sigue.
create or replace function private.purge_email_bodies() returns void
language sql security definer set search_path = '' as $$
  delete from public.email_bodies b using public.email_log l where l.id = b.id and l.at < now() - interval '90 days'
$$;
revoke all on function private.purge_email_bodies() from public, anon, authenticated;

select cron.schedule('euml-email-bodies', '37 5 * * *', $$select private.purge_email_bodies()$$);
