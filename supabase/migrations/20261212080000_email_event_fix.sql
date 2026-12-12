-- Webhook de Resend: cada evento fallaba con "cannot extract elements from an object" porque Resend manda las etiquetas
-- (tags) como objeto {nombre: valor}, no como lista. Ahora se leen de las dos formas.
-- Además, la cuenta de Resend la comparten otros proyectos (PotroNET...): solo se guardan los correos de eUML, los que
-- ya registró el servidor al mandarlos o los que salen de una dirección @euml.dev (los de Supabase Auth por SMTP).
-- Devuelve null cuando el correo no es de eUML.

create or replace function public.email_event(eid text, typ text, at_ timestamptz, payload jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  st text := replace(typ, 'email.', '');
  rank_new integer;
  cur text;
  tags jsonb := payload -> 'tags';
  tag_type text;
begin
  if not exists (select 1 from public.email_log l where l.id = eid)
     and coalesce(payload ->> 'from', '') !~* '@euml\.dev>?\s*$' then
    return null;
  end if;
  tag_type := case jsonb_typeof(tags)
    when 'object' then tags ->> 'type'
    when 'array' then (select t ->> 'value' from jsonb_array_elements(tags) t where t ->> 'name' = 'type' limit 1)
  end;
  rank_new := case st when 'complained' then 6 when 'bounced' then 5 when 'failed' then 5 when 'clicked' then 4 when 'opened' then 3
    when 'delivered' then 2 when 'delivery_delayed' then 1 else 0 end;
  insert into public.email_log (id, at, to_email, sender, subject, type, status, last_event_at, events)
  values (eid, coalesce((payload ->> 'created_at')::timestamptz, at_), payload -> 'to' ->> 0, payload ->> 'from', payload ->> 'subject',
    tag_type, st, at_, jsonb_build_array(jsonb_build_object('type', st, 'at', at_)))
  on conflict (id) do update set
    events = public.email_log.events || jsonb_build_array(jsonb_build_object('type', st, 'at', at_)),
    last_event_at = greatest(public.email_log.last_event_at, at_),
    type = coalesce(public.email_log.type, excluded.type),
    status = case when rank_new >= (case public.email_log.status when 'complained' then 6 when 'bounced' then 5 when 'failed' then 5
      when 'clicked' then 4 when 'opened' then 3 when 'delivered' then 2 when 'delivery_delayed' then 1 else 0 end)
      then st else public.email_log.status end
  returning status into cur;
  if st in ('bounced', 'complained') then
    perform private.raise_alert('email_' || st, case when st = 'complained' then 'critical' else 'warn' end,
      case when st = 'complained' then 'Un correo se marcó como spam' else 'Un correo rebotó' end,
      jsonb_build_object('to', payload -> 'to' ->> 0, 'subject', payload ->> 'subject'), 'email_' || st || ':' || to_char(now(), 'YYYY-MM-DD'));
  end if;
  return cur;
end $$;

-- Lo que ya se coló de otros proyectos.
delete from public.email_log where user_id is null and type is null and coalesce(sender, '') !~* '@euml\.dev>?\s*$' and sender <> 'notifications' and sender <> 'billing';
