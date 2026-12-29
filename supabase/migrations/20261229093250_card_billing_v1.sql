-- Phase CARD (D277): paid plans and sponsorship are paid by card on SifaloPay's
-- hosted checkout. Crypto (D256 to D263) stops being offered.
--
-- Expand step (D246): everything here is new or widened, so the code live
-- before this deploy keeps working. The NOWPayments functions and the empty
-- crypto_payments table go in a later contract migration.
--
--   billing_start_card_checkout (the customer) -> SifaloPay page ->
--   return address or signed webhook -> the server asks SifaloPay about the
--   payment (verify v2) -> billing_card_update (service role) ->
--   paid -> billing_activate (the same audited function as before)

-- 1. Vocabulary ---------------------------------------------------------------

alter table public.billing_requests drop constraint billing_requests_provider_check;
alter table public.billing_requests add constraint billing_requests_provider_check
  check (provider = any (array['manual', 'stripe', 'nowpayments', 'sifalopay']));

alter table public.subscriptions drop constraint subscriptions_provider_check;
alter table public.subscriptions add constraint subscriptions_provider_check
  check (provider = any (array['manual', 'stripe', 'nowpayments', 'sifalopay']));

alter table public.invoices drop constraint invoices_provider_check;
alter table public.invoices add constraint invoices_provider_check
  check (provider = any (array['payoneer', 'stripe', 'nowpayments', 'sifalopay']));

-- Paid by a payment provider's own answer, so nobody is recorded as verifying it.
alter table public.invoices drop constraint invoices_check;
alter table public.invoices add constraint invoices_check check (
  status <> 'paid' or (paid_at is not null and payment_ref is not null
                       and (verified_by is not null or provider = any (array['nowpayments', 'sifalopay']))));

-- 2. What SifaloPay reported, per payment ------------------------------------
--
-- The payer's account (a masked card, but a full number for a mobile wallet)
-- is deliberately not stored: nothing here needs it.

create table public.card_payments (
  sid text primary key check (sid ~ '^[^[:space:]]{1,120}$'),
  request_id uuid not null references public.billing_requests(id) on delete restrict,
  txn_type text not null check (txn_type = any (array['DEBIT', 'REFUND'])),
  ref_sid text check (ref_sid is null or char_length(ref_sid) <= 120),
  status text not null check (status = any (array['success', 'pending', 'failed', 'refunded'])),
  code integer not null,
  method text check (method is null or char_length(method) <= 40),
  amount numeric check (amount is null or amount >= 0),
  currency text check (currency is null or char_length(currency) <= 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index card_payments_request_idx on public.card_payments (request_id);

-- D119: nobody by default. Read own or billing.read; written only by
-- billing_card_update.
revoke all on public.card_payments from public, anon, authenticated;
alter table public.card_payments enable row level security;
grant select on public.card_payments to authenticated;
create policy card_payments_read on public.card_payments for select to authenticated using (
  public.has_admin_capability('billing.read')
  or exists (select 1 from public.billing_requests r
             where r.id = card_payments.request_id and r.user_id = (select auth.uid())));

-- 3. Start a checkout (the customer) ----------------------------------------
--
-- The price comes from billing_prices, never from the caller. The Celpare
-- reference is made here too: SifaloPay has no invoice of its own to record.

create function public.billing_start_card_checkout(
  p_kind text, p_plan text, p_period text, p_tool_id uuid,
  p_billing_name text, p_billing_email text, p_country text,
  p_company text, p_address text, p_tax_id text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_price public.billing_prices;
  v_id uuid;
  v_seq text;
  v_old record;
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'not_authorised' using errcode = '42501';
  end if;
  select * into v_price from public.billing_prices
   where kind = p_kind and plan = p_plan and period = p_period and active;
  if v_price.kind is null then raise exception 'invalid_plan' using errcode = '22023'; end if;
  if p_kind in ('developer', 'sponsorship') and not public.is_active_developer() then
    raise exception 'developer_required' using errcode = '42501';
  end if;
  if p_kind = 'sponsorship' then
    if not exists (select 1 from public.tools
                   where id = p_tool_id and developer_id = v_uid and status = 'approved') then
      raise exception 'tool_not_eligible' using errcode = '22023';
    end if;
  elsif p_tool_id is not null then
    raise exception 'tool_not_expected' using errcode = '22023';
  end if;
  if (select count(*) from public.billing_requests
       where user_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too_many_requests' using errcode = '54000';
  end if;

  -- An unpaid checkout for the same thing is replaced, so changing your mind
  -- needs no support email. One with a payment still pending is not.
  for v_old in
    select r.id from public.billing_requests r
     where r.user_id = v_uid and r.kind = p_kind and r.tool_id is not distinct from p_tool_id
       and r.status = 'awaiting_payment'
       and not exists (select 1 from public.card_payments c
                       where c.request_id = r.id and c.status = 'pending'
                         and c.updated_at > now() - interval '1 hour')
       and not exists (select 1 from public.crypto_payments c
                       where c.request_id = r.id
                         and c.status in ('confirming', 'confirmed', 'sending', 'finished'))
     for update
  loop
    update public.billing_requests set status = 'expired', updated_at = now() where id = v_old.id;
    update public.invoices set status = 'void' where request_id = v_old.id and status = 'sent';
    perform public.billing_log(v_old.id, 'awaiting_payment', 'expired', 'Replaced by a new checkout');
  end loop;

  insert into public.billing_requests
    (user_id, kind, plan, period, tool_id, amount_cents, currency, status, provider,
     billing_name, billing_email, company, country, address, tax_id)
  values
    (v_uid, p_kind, p_plan, p_period, p_tool_id, v_price.amount_cents, v_price.currency,
     'awaiting_payment', 'sifalopay',
     btrim(p_billing_name), lower(btrim(p_billing_email)), nullif(btrim(coalesce(p_company, '')), ''),
     upper(btrim(p_country)), nullif(btrim(coalesce(p_address, '')), ''),
     nullif(btrim(coalesce(p_tax_id, '')), ''))
  returning id into v_id;

  v_seq := nextval('public.billing_invoice_seq')::text;
  insert into public.invoices (request_id, number, amount_cents, currency, provider, provider_invoice_ref)
  values (v_id,
          'CP-' || to_char(now() at time zone 'UTC', 'YYYY') || '-' || lpad(v_seq, greatest(4, length(v_seq)), '0'),
          v_price.amount_cents, v_price.currency, 'sifalopay', v_id::text);

  perform public.billing_log(v_id, null, 'awaiting_payment');
  return v_id;
exception
  when unique_violation then
    raise exception 'request_already_open' using errcode = '23505';
end;
$$;

revoke execute on function public.billing_start_card_checkout(text, text, text, uuid, text, text, text, text, text, text) from public, anon;
grant execute on function public.billing_start_card_checkout(text, text, text, uuid, text, text, text, text, text, text) to authenticated;

-- 4. Apply a payment (the server, service role) ------------------------------
--
-- p_payment is what SifaloPay's authenticated verify v2 answered, never a
-- webhook body and never anything from the customer's address bar. Safe to
-- repeat: the return address, the webhook and a retry may all arrive.

create function public.billing_card_update(p_payment jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.billing_requests;
  inv public.invoices;
  v_sid text := btrim(coalesce(p_payment->>'sid', ''));
  v_status text := lower(coalesce(p_payment->>'status', ''));
  v_code integer := case when p_payment->>'code' ~ '^[0-9]{1,6}$' then (p_payment->>'code')::integer end;
  v_type text := upper(coalesce(nullif(p_payment->>'txn_type', ''), 'DEBIT'));
  v_ref text := nullif(btrim(coalesce(p_payment->>'ref_txn_sid', '')), '');
  v_order text := btrim(coalesce(p_payment->>'order_id', ''));
  v_amount numeric := case when p_payment->>'amount' ~ '^[0-9]{1,9}(\.[0-9]{1,6})?$' then (p_payment->>'amount')::numeric end;
  v_ccy text := upper(coalesce(p_payment->>'currency', ''));
  v_req uuid;
  v_before text;
  v_old record;
begin
  if v_sid = '' or v_code is null then raise exception 'payment_invalid' using errcode = '22023'; end if;

  -- A refund points at the payment it reverses; its own order id may differ.
  if v_type = 'REFUND' then
    select request_id into v_req from public.card_payments where sid = v_ref and txn_type = 'DEBIT';
  elsif v_order ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_req := v_order::uuid;
  end if;
  select * into r from public.billing_requests where id = v_req for update;
  if r.id is null then raise exception 'request_not_found' using errcode = 'P0002'; end if;
  if r.provider <> 'sifalopay' then raise exception 'wrong_provider' using errcode = '22023'; end if;
  select * into inv from public.invoices where request_id = r.id;
  if inv.id is null then raise exception 'invoice_not_found' using errcode = 'P0002'; end if;

  select status into v_before from public.card_payments where sid = v_sid;
  insert into public.card_payments as c
    (sid, request_id, txn_type, ref_sid, status, code, method, amount, currency)
  values
    (v_sid, r.id, v_type, v_ref, v_status, v_code, left(nullif(p_payment->>'payment_type', ''), 40), v_amount, left(v_ccy, 8))
  on conflict (sid) do update set
    status = excluded.status, code = excluded.code, method = coalesce(excluded.method, c.method),
    amount = excluded.amount, currency = excluded.currency, updated_at = now()
  where c.request_id = excluded.request_id;
  if not found then raise exception 'payment_belongs_elsewhere' using errcode = '22023'; end if;

  if v_type = 'REFUND' then
    if v_code not in (601, 605) or v_before is not null then
      return jsonb_build_object('request_id', r.id, 'result', 'noted');
    end if;
    perform public.admin_audit('billing.payment_refunded', 'billing_request', r.id::text, r.billing_email,
      null, null, jsonb_build_object('sid', v_sid, 'ref_sid', v_ref, 'amount', v_amount, 'currency', v_ccy));
    return jsonb_build_object('request_id', r.id, 'result', 'refunded');
  end if;

  if v_status = 'pending' then return jsonb_build_object('request_id', r.id, 'result', 'pending'); end if;
  if v_status <> 'success' or v_code <> 601 then
    -- A declined card leaves the checkout open: the customer can try again.
    return jsonb_build_object('request_id', r.id, 'result', 'failed');
  end if;

  if r.status = 'paid' then
    if inv.payment_ref = v_sid then return jsonb_build_object('request_id', r.id, 'result', 'already_paid'); end if;
    if v_before = 'success' then return jsonb_build_object('request_id', r.id, 'result', 'noted'); end if;
    perform public.admin_audit('billing.payment_duplicate', 'billing_request', r.id::text, r.billing_email,
      'Paid twice: refund the second payment', null, jsonb_build_object('sid', v_sid, 'first_sid', inv.payment_ref));
    return jsonb_build_object('request_id', r.id, 'result', 'duplicate');
  end if;

  -- An old, replaced checkout paid after a newer one was: switching it on would
  -- swap the plan they just bought for the one they left. An admin refunds it.
  if r.status = 'expired' and exists (
    select 1 from public.subscriptions s join public.invoices i on i.id = s.last_invoice_id
     where s.user_id = r.user_id and s.kind = r.kind and s.tool_id is not distinct from r.tool_id
       and s.status = 'active' and i.paid_at >= r.created_at
  ) then
    if v_before = 'success' then return jsonb_build_object('request_id', r.id, 'result', 'noted'); end if;
    perform public.admin_audit('billing.payment_duplicate', 'billing_request', r.id::text, r.billing_email,
      'An old checkout was paid after a newer one: refund this payment', null, jsonb_build_object('sid', v_sid));
    return jsonb_build_object('request_id', r.id, 'result', 'duplicate');
  end if;

  -- The price Celpare set, in US dollars, on a checkout that was not closed by an admin.
  if v_ccy <> 'USD' or v_amount is null or round(v_amount * 100) < r.amount_cents
     or r.status not in ('awaiting_payment', 'expired') then
    if v_before = 'success' then return jsonb_build_object('request_id', r.id, 'result', 'noted'); end if;
    perform public.admin_audit('billing.payment_mismatch', 'billing_request', r.id::text, r.billing_email,
      'Payment does not match the request', null,
      jsonb_build_object('sid', v_sid, 'amount', v_amount, 'currency', v_ccy,
                         'expected_cents', r.amount_cents, 'request_status', r.status));
    return jsonb_build_object('request_id', r.id, 'result', 'mismatch');
  end if;

  -- A newer unpaid checkout for the same thing gives way to money received.
  for v_old in
    select id from public.billing_requests
     where user_id = r.user_id and kind = r.kind and tool_id is not distinct from r.tool_id
       and id <> r.id and status = 'awaiting_payment'
     for update
  loop
    update public.billing_requests set status = 'expired', updated_at = now() where id = v_old.id;
    update public.invoices set status = 'void' where request_id = v_old.id and status = 'sent';
    perform public.billing_log(v_old.id, 'awaiting_payment', 'expired', 'An earlier checkout was paid');
  end loop;

  update public.invoices set status = 'paid', paid_at = now(), payment_ref = v_sid where id = inv.id;
  update public.billing_requests set status = 'paid', decided_at = now(), updated_at = now() where id = r.id;
  perform public.billing_log(r.id, r.status, 'paid', 'SifaloPay ' || v_sid);
  perform public.admin_audit('billing.payment_received', 'billing_request', r.id::text, r.billing_email, null,
    jsonb_build_object('status', r.status),
    jsonb_build_object('status', 'paid', 'invoice', inv.number, 'sid', v_sid,
                       'method', p_payment->>'payment_type', 'amount', v_amount));

  -- If the plan cannot switch on (the account was deleted meanwhile), the
  -- payment is still recorded and an admin is told, rather than all of it
  -- rolling back as if no money had arrived.
  begin
    perform public.billing_activate(r.id);
  exception when others then
    perform public.admin_audit('billing.activation_failed', 'billing_request', r.id::text, r.billing_email,
      left(sqlerrm, 200), null, jsonb_build_object('sid', v_sid));
    return jsonb_build_object('request_id', r.id, 'result', 'not_activated');
  end;
  return jsonb_build_object('request_id', r.id, 'result', 'activated');
end;
$$;

revoke execute on function public.billing_card_update(jsonb) from public, anon, authenticated;
grant execute on function public.billing_card_update(jsonb) to service_role;
