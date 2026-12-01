-- =============================================================================
-- Return restocking must fail closed when an expected inventory row is missing.
--
-- Products and variants seed their inventory rows when created. A missing row
-- therefore indicates an invariant failure/data drift, not zero stock. Do not
-- silently skip it or fabricate a replacement row during a return: raising
-- here rolls back every stock update/ledger row already made by this RPC call,
-- and leaves the return available for retry after the inventory issue is fixed.
--
-- The normal return-shipping path already uses _restock_return_items. The
-- legacy refunded-return condition path is routed through the same helper so
-- both paths enforce the same all-or-nothing rule.
-- =============================================================================

begin;

create or replace function public._restock_return_items(p_return_id uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request       public.return_requests;
  v_order         public.orders;
  v_item          record;
  v_inventory     public.inventory;
  v_item_count    integer := 0;
begin
  select * into v_request
  from public.return_requests
  where id = p_return_id;
  if not found then
    raise exception 'Return request not found' using errcode = 'P0002';
  end if;

  select * into v_order
  from public.orders
  where id = v_request.order_id;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  if v_request.order_item_id is null then
    -- A stable lock order also makes multi-item restocking predictable when
    -- several inventory rows must be locked by concurrent transactions.
    for v_item in
      select id, product_id, variant_id, quantity
      from public.order_items
      where order_id = v_request.order_id
      order by id
    loop
      if v_item.variant_id is not null then
        select * into v_inventory
        from public.inventory
        where variant_id = v_item.variant_id
        for update;
      else
        select * into v_inventory
        from public.inventory
        where product_id = v_item.product_id
          and variant_id is null
        for update;
      end if;

      if not found then
        raise exception
          'Inventory row missing for returned product %, variant %; no stock was restocked',
          v_item.product_id,
          coalesce(v_item.variant_id::text, 'none')
          using errcode = '23514';
      end if;

      update public.inventory
      set quantity = v_inventory.quantity + v_item.quantity
      where id = v_inventory.id;

      insert into public.stock_adjustments (
        product_id, variant_id, shop_id, delta, previous_quantity, new_quantity,
        reason, note, related_order_id, created_by
      ) values (
        v_item.product_id, v_item.variant_id, v_inventory.shop_id, v_item.quantity,
        v_inventory.quantity, v_inventory.quantity + v_item.quantity,
        'return_restock', 'Restocked from approved return on order ' || v_order.order_number,
        v_order.id, p_actor
      );
      v_item_count := v_item_count + 1;
    end loop;

    if v_item_count = 0 then
      raise exception 'No order items found for this return; no stock was restocked'
        using errcode = '23514';
    end if;
  else
    select product_id, variant_id, quantity into v_item
    from public.order_items
    where id = v_request.order_item_id
      and order_id = v_request.order_id;
    if not found then
      raise exception 'Returned order item not found; no stock was restocked'
        using errcode = '23514';
    end if;

    if v_item.variant_id is not null then
      select * into v_inventory
      from public.inventory
      where variant_id = v_item.variant_id
      for update;
    else
      select * into v_inventory
      from public.inventory
      where product_id = v_item.product_id
        and variant_id is null
      for update;
    end if;

    if not found then
      raise exception
        'Inventory row missing for returned product %, variant %; no stock was restocked',
        v_item.product_id,
        coalesce(v_item.variant_id::text, 'none')
        using errcode = '23514';
    end if;

    update public.inventory
    set quantity = v_inventory.quantity + v_item.quantity
    where id = v_inventory.id;

    insert into public.stock_adjustments (
      product_id, variant_id, shop_id, delta, previous_quantity, new_quantity,
      reason, note, related_order_id, created_by
    ) values (
      v_item.product_id, v_item.variant_id, v_inventory.shop_id, v_item.quantity,
      v_inventory.quantity, v_inventory.quantity + v_item.quantity,
      'return_restock', 'Restocked from approved return on order ' || v_order.order_number,
      v_order.id, p_actor
    );
  end if;
end;
$$;

revoke all on function public._restock_return_items(uuid, uuid) from public, anon, authenticated;

-- The refunded-return compatibility path used to duplicate the restock loop.
-- Keep its role/state checks and non-sellable behavior, but share the guarded,
-- transactional stock write path with record_return_received.
create or replace function public.record_return_item_condition(
  p_return_id uuid,
  p_condition text,
  p_note text default null
)
returns public.return_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := (select auth.uid());
  v_request   public.return_requests;
  v_order     public.orders;
  v_note      text;
begin
  if v_uid is null then
    raise exception 'You must be signed in to record item condition' using errcode = '42501';
  end if;

  if p_condition is null or p_condition not in ('sellable', 'not_sellable') then
    raise exception 'Invalid condition' using errcode = '22023';
  end if;
  if p_note is not null then
    v_note := nullif(trim(p_note), '');
    if v_note is not null and char_length(v_note) > 500 then
      raise exception 'Note is too long' using errcode = '22023';
    end if;
  end if;

  select * into v_request
  from public.return_requests
  where id = p_return_id
  for update;
  if not found then
    raise exception 'Return request not found' using errcode = 'P0002';
  end if;

  if v_request.status <> 'refunded' then
    raise exception 'Only a refunded return request can have its item condition recorded'
      using errcode = '23514';
  end if;

  if v_request.restocked_at is not null or v_request.marked_unsellable_at is not null then
    raise exception 'This return''s item condition has already been recorded'
      using errcode = '23514';
  end if;

  select * into v_order
  from public.orders
  where id = v_request.order_id
  for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  if v_uid <> v_order.seller_id
     and not public.is_admin()
     and not public.is_shop_member(v_order.shop_id)
  then
    raise exception 'You do not have permission to record this return''s item condition'
      using errcode = '42501';
  end if;

  if p_condition = 'not_sellable' then
    update public.return_requests
    set marked_unsellable_at = now(),
        condition_note = v_note,
        condition_recorded_by = v_uid
    where id = p_return_id
    returning * into v_request;

    return v_request;
  end if;

  perform public._restock_return_items(p_return_id, v_uid);

  update public.return_requests
  set restocked_at = now(),
      condition_note = v_note,
      condition_recorded_by = v_uid
  where id = p_return_id
  returning * into v_request;

  return v_request;
end;
$$;

revoke all on function public.record_return_item_condition(uuid, text, text) from public, anon;
grant execute on function public.record_return_item_condition(uuid, text, text) to authenticated;

commit;
