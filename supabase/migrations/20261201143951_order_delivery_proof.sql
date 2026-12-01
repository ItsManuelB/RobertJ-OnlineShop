begin;

-- A lightweight, durable proof record for completed deliveries. Buyer receipt
-- confirmation remains an independent buyer action on orders.
create table public.order_delivery_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id),
  recipient_name text not null,
  recorded_by uuid references public.profiles (id) on delete set null,
  recorded_at timestamptz not null default now(),
  constraint order_delivery_proofs_recipient_name_length
    check (char_length(btrim(recipient_name)) between 1 and 120)
);

comment on table public.order_delivery_proofs is
  'Immutable seller/admin delivery acknowledgment: recipient name and server-recorded timestamp. Separate from buyer receipt confirmation.';

alter table public.order_delivery_proofs enable row level security;

create policy "order participants read delivery proof"
  on public.order_delivery_proofs for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.buyer_id = (select auth.uid())
          or public.can_manage_shop_resource(o.shop_id, o.seller_id)
          or public.is_admin()
        )
    )
  );

revoke all on public.order_delivery_proofs from public, anon, authenticated;
grant select on public.order_delivery_proofs to authenticated;
-- No direct insert/update/delete grants or policies: the RPC validates the
-- caller, delivery state, and recipient, and proof records are immutable.

create or replace function public.record_order_delivery_proof(
  p_order_id uuid,
  p_recipient_name text
)
returns public.order_delivery_proofs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_order public.orders;
  v_proof public.order_delivery_proofs;
  v_recipient text := btrim(coalesce(p_recipient_name, ''));
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if char_length(v_recipient) not between 1 and 120 then
    raise exception 'Recipient name must be between 1 and 120 characters' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  if not (
    public.is_admin()
    or public.can_manage_shop_resource(v_order.shop_id, v_order.seller_id)
  ) then
    raise exception 'Not authorized to record delivery proof for this order' using errcode = '42501';
  end if;

  if v_order.order_status <> 'delivered' then
    raise exception 'Delivery proof can only be recorded for delivered orders' using errcode = '23514';
  end if;

  insert into public.order_delivery_proofs (order_id, recipient_name, recorded_by)
  values (p_order_id, v_recipient, v_uid)
  on conflict (order_id) do nothing;

  select * into v_proof
  from public.order_delivery_proofs
  where order_id = p_order_id;

  return v_proof;
end;
$$;

revoke all on function public.record_order_delivery_proof(uuid, text) from public, anon;
grant execute on function public.record_order_delivery_proof(uuid, text) to authenticated;

commit;
