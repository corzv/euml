-- Un plan solo cuenta como pagado si tiene una suscripción de Stripe.
--
-- Algunos espacios tienen el plan puesto a mano en billing_plan, sin suscripción. El panel los contaba como ingreso;
-- ahora salen como otorgados, sin monto. Nadie pierde su plan: solo cambia lo que lee el panel.

create or replace function private.user_plans(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) - 'rank_' order by x.rank_, x.plan desc), '[]'::jsonb) from (
    select w.id workspace_id, w.name workspace, w.kind, w.plan, w.seats,
      case when w.owner_id = uid then case when b.paid then 'billing' else 'grant' end else 'team' end source,
      case when w.owner_id <> uid then 3 when b.paid then 1 else 2 end rank_,
      w.subscription_status status, w.current_period_end period_end, w.cancel_at_period_end cancels,
      case when w.owner_id = uid and b.paid then case w.billing_plan when 'pro' then 8 when 'team' then 12 * w.billing_seats else 0 end else 0 end amount_usd,
      (select count(*) from public.workspace_members m2 where m2.workspace_id = w.id) members,
      g.id grant_id, g.created_at granted_at, w.plan_grant_until until, g.note,
      case when w.owner_id <> uid then (select jsonb_build_object('id', u.id, 'email', u.email, 'name', p.name)
        from auth.users u left join public.profiles p on p.id = u.id where u.id = w.owner_id) end payer
    from public.workspace_members m
    join public.workspaces w on w.id = m.workspace_id
    cross join lateral (select w.plan_source = 'billing' and w.stripe_subscription_id is not null paid) b
    left join lateral (select pg.id, pg.created_at, pg.note from public.plan_grants pg
      where w.plan_source = 'grant' and pg.workspace_id = w.id and pg.revoked_at is null and pg.starts_at <= now()
        and (pg.expires_at is null or pg.expires_at > now())
      order by pg.plan desc, pg.expires_at desc nulls first limit 1) g on true
    where m.user_id = uid and w.plan <> 'free'
  ) x
$$;
