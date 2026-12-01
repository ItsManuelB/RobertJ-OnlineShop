begin;

-- A non-sellable inspection must carry a reason in both return paths. Keep
-- validation in the RPCs so direct callers cannot bypass the UI requirement.
create or replace function public.record_return_received(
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
  v_uid uuid := (select auth.uid());
  v_request public.return_requests;
  v_order public.orders;
  v_note text := nullif(trim(p_note), '');
begin
  if v_uid is null then
    raise exception 'You must be signed in to record a received return' using errcode = '42501';
  end if;

  if p_condition is null or p_condition not in ('sellable', 'not_sellable') then
    raise exception 'Invalid condition' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Note is too long' using errcode = '22023';
  end if;
  if p_condition = 'not_sellable' and v_note is null then
    raise exception 'An inspection note is required when an item is not sellable' using errcode = '22023';
  end if;

  select * into v_request from public.return_requests where id = p_return_id for update;
  if not found then
    raise exception 'Return request not found' using errcode = 'P0002';
  end if;
  if v_request.status <> 'return_shipped' then
    raise exception 'This return has not been shipped back yet' using errcode = '23514';
  end if;

  select * into v_order from public.orders where id = v_request.order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_uid <> v_order.seller_id
     and not public.is_admin()
     and not public.is_shop_member(v_order.shop_id)
  then
    raise exception 'You do not have permission to receive this return' using errcode = '42501';
  end if;

  if p_condition = 'sellable' then
    perform public._restock_return_items(p_return_id, v_uid);
  end if;

  update public.return_requests
  set status = 'return_received',
      return_received_at = now(),
      return_received_by = v_uid,
      return_inspection = p_condition,
      restocked_at = case when p_condition = 'sellable' then now() else restocked_at end,
      marked_unsellable_at = case when p_condition = 'not_sellable' then now() else marked_unsellable_at end,
      condition_note = v_note,
      condition_recorded_by = v_uid
  where id = p_return_id
  returning * into v_request;
  return v_request;
end;
$$;

revoke all on function public.record_return_received(uuid, text, text) from public, anon;
grant execute on function public.record_return_received(uuid, text, text) to authenticated;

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
  v_uid uuid := (select auth.uid());
  v_request public.return_requests;
  v_order public.orders;
  v_note text;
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
  if p_condition = 'not_sellable' and v_note is null then
    raise exception 'An inspection note is required when an item is not sellable' using errcode = '22023';
  end if;

  select * into v_request from public.return_requests where id = p_return_id for update;
  if not found then
    raise exception 'Return request not found' using errcode = 'P0002';
  end if;
  if v_request.status <> 'refunded' then
    raise exception 'Only a refunded return request can have its item condition recorded' using errcode = '23514';
  end if;
  if v_request.restocked_at is not null or v_request.marked_unsellable_at is not null then
    raise exception 'This return''s item condition has already been recorded' using errcode = '23514';
  end if;

  select * into v_order from public.orders where id = v_request.order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_uid <> v_order.seller_id
     and not public.is_admin()
     and not public.is_shop_member(v_order.shop_id)
  then
    raise exception 'You do not have permission to record this return''s item condition' using errcode = '42501';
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
