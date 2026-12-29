-- Phase CARD, second step (D278). Expand only (D246):
--   1. buying asks for no details: name and email come from the account
--   2. test payments, for the founder, on SifaloPay's staging system
--   3. a notification before a plan or sponsorship ends
-- The functions of card_billing_v1 stay, and the code live before this deploy
-- keeps using them.

-- 1. No details asked -------------------------------------------------------

alter table public.billing_requests alter column country drop not null;

-- 2. Test payments ----------------------------------------------------------
--
-- A test request can only be settled by an answer from the staging system, and
-- a live request only by the live one, so a test card can never buy a real plan.

alter table public.billing_requests add column is_test boolean not null default false;

create function public.billing_buy(p_kind text, p_plan text, p_period text, p_tool_id uuid, p_test boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text;
  v_email text;
  v_id uuid;
begin
  if v_uid is null then raise exception 'not_authorised' using errcode = '42501'; end if;
  -- Only the founder (billing.verify is super_admin's) may pay with a test card.
  if coalesce(p_test, false) and not public.has_admin_capability('billing.verify') then
    raise exception 'not_authorised' using errcode = '42501';
  end if;
  select left(coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.username::text), ''), 'Celpare customer'), 120), u.email
    into v_name, v_email
    from auth.users u left join public.profiles p on p.id = u.id
   where u.id = v_uid;
  -- The same checks, price and invoice as before. ZZ is no country; it is cleared below.
  v_id := public.billing_start_card_checkout(p_kind, p_plan, p_period, p_tool_id, v_name, v_email, 'ZZ', null, null, null);
  update public.billing_requests set country = null, is_test = coalesce(p_test, false) where id = v_id;
  return v_id;
end;
$$;

revoke execute on function public.billing_buy(text, text, text, uuid, boolean) from public, anon;
grant execute on function public.billing_buy(text, text, text, uuid, boolean) to authenticated;

-- p_test says which SifaloPay system gave the answer. A paid test adds one day,
-- not a month or a year, so testing leaves nothing behind for long.
create function public.billing_card_settle(p_payment jsonb, p_test boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req uuid;
  r public.billing_requests;
  v_prev timestamptz;
  v_end timestamptz;
  v_out jsonb;
begin
  if upper(coalesce(p_payment->>'txn_type', '')) = 'REFUND' then
    select request_id into v_req from public.card_payments
     where sid = btrim(coalesce(p_payment->>'ref_txn_sid', '')) and txn_type = 'DEBIT';
  elsif btrim(coalesce(p_payment->>'order_id', '')) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_req := btrim(p_payment->>'order_id')::uuid;
  end if;
  select * into r from public.billing_requests where id = v_req for update;
  if r.id is null then raise exception 'request_not_found' using errcode = 'P0002'; end if;
  if r.is_test is distinct from coalesce(p_test, false) then
    raise exception 'wrong_mode' using errcode = '22023';
  end if;

  if r.is_test then
    select current_period_end into v_prev from public.subscriptions
     where user_id = r.user_id and kind = r.kind and plan = r.plan
       and tool_id is not distinct from r.tool_id and status = 'active';
  end if;

  v_out := public.billing_card_update(p_payment);

  if r.is_test and v_out->>'result' = 'activated' then
    v_end := greatest(coalesce(v_prev, now()), now()) + interval '1 day';
    select * into r from public.billing_requests where id = r.id;
    update public.subscriptions set current_period_end = v_end, updated_at = now() where id = r.subscription_id;
    update public.tool_sponsorships set ends_at = v_end
     where id = (select sponsorship_id from public.subscriptions where id = r.subscription_id);
  end if;
  return v_out;
end;
$$;

revoke execute on function public.billing_card_settle(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.billing_card_settle(jsonb, boolean) to service_role;

-- 3. Before it ends -----------------------------------------------------------
--
-- SifaloPay cannot charge a card again by itself, so nothing renews without the
-- customer. They are told a week before and again in the last two days. Not a
-- preference: it is about something they paid for.

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind = any (array[
  'like', 'comment', 'reply', 'repost', 'follow', 'friend', 'mention', 'post_milestone', 'post_lifecycle',
  'billing_renewal']));

create function public.billing_renewal_notices()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_n integer;
begin
  insert into public.notifications (recipient_id, kind, group_key, data)
  select s.user_id, 'billing_renewal',
         'renew:' || s.id || ':' || to_char(s.current_period_end at time zone 'UTC', 'YYYY-MM-DD') || ':'
           || case when s.current_period_end <= now() + interval '2 days' then 'last' else 'week' end,
         jsonb_build_object('kind', s.kind, 'plan', s.plan, 'tool', t.name,
                            'ends_on', to_char(s.current_period_end at time zone 'UTC', 'YYYY-MM-DD'))
    from public.subscriptions s left join public.tools t on t.id = s.tool_id
   where s.status = 'active' and s.user_id is not null
     and s.current_period_end > now() and s.current_period_end <= now() + interval '7 days'
  on conflict (recipient_id, group_key) where group_key is not null do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke execute on function public.billing_renewal_notices() from public, anon, authenticated;

-- my_notifications hides a row with nobody behind it, except for these kinds.
do $$
declare d text;
begin
  d := replace(pg_get_functiondef('public.my_notifications(timestamptz, integer, text)'::regprocedure),
               '(''post_milestone'', ''post_lifecycle'')', '(''post_milestone'', ''post_lifecycle'', ''billing_renewal'')');
  if (length(d) - length(replace(d, 'billing_renewal', ''))) / length('billing_renewal') <> 2 then
    raise exception 'my_notifications patch did not apply';
  end if;
  execute d;
end $$;

select cron.alter_job(
  (select jobid from cron.job where jobname = 'billing-expire-due'),
  command := 'select public.billing_expire_due(); select public.billing_renewal_notices();');
