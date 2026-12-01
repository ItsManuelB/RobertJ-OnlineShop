begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(27);

-- Isolated fixtures; the test transaction is rolled back at the end.
insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('d0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'return-restock-seller@test.invalid', '', now(), '{}', '{}', now(), now()),
  ('d0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'return-restock-buyer@test.invalid', '', now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, role, full_name, is_active)
values
  ('d0000000-0000-4000-8000-000000000001', 'seller', 'Return Restock Seller', true),
  ('d0000000-0000-4000-8000-000000000002', 'buyer', 'Return Restock Buyer', true)
on conflict (id) do update set role = excluded.role, is_active = excluded.is_active;

insert into public.shops (id, name, slug, active)
values ('d1000000-0000-4000-8000-000000000001', 'Return Restock Test Shop', 'return-restock-test-shop', true)
on conflict (id) do nothing;

insert into public.shop_users (shop_id, user_id)
values ('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.products (id, seller_id, shop_id, title, slug, price_cents, status, quantity)
values
  ('d2000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Rollback first item', 'return-restock-first', 1000, 'draft', 0),
  ('d2000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Rollback missing item', 'return-restock-second', 1000, 'draft', 0),
  ('d2000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Legacy missing item', 'return-restock-legacy', 1000, 'draft', 0),
  ('d2000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Successful item', 'return-restock-success', 1000, 'draft', 0),
  ('d2000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Unsellable item', 'return-restock-unsellable', 1000, 'draft', 0)
on conflict (id) do nothing;

-- The legacy case uses a variant so the regression also covers inventory's
-- variant_id lookup, while leaving the parent product inventory row present.
insert into public.product_variants (id, product_id, seller_id, shop_id, color, size)
values (
  'd6000000-0000-4000-8000-000000000001',
  'd2000000-0000-4000-8000-000000000003',
  'd0000000-0000-4000-8000-000000000001',
  'd1000000-0000-4000-8000-000000000001',
  'Blue', 'M'
)
on conflict (id) do nothing;

insert into public.orders (
  id, order_number, buyer_id, seller_id, shop_id, subtotal_cents,
  shipping_fee_cents, total_cents, currency, shipping_address,
  order_status, payment_method, payment_status
)
values
  ('d3000000-0000-4000-8000-000000000001', 'TEST-RETURN-RESTOCK-WHOLE', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 3000, 0, 3000, 'PHP', '{"full_name":"Test Buyer","line1":"1 Test St","city":"Manila","postal_code":"1000","country":"PH"}', 'delivered', 'cod', 'paid'),
  ('d3000000-0000-4000-8000-000000000002', 'TEST-RETURN-RESTOCK-LEGACY', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 1000, 0, 1000, 'PHP', '{"full_name":"Test Buyer","line1":"1 Test St","city":"Manila","postal_code":"1000","country":"PH"}', 'delivered', 'cod', 'paid'),
  ('d3000000-0000-4000-8000-000000000003', 'TEST-RETURN-RESTOCK-SUCCESS', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 2000, 0, 2000, 'PHP', '{"full_name":"Test Buyer","line1":"1 Test St","city":"Manila","postal_code":"1000","country":"PH"}', 'delivered', 'cod', 'paid'),
  ('d3000000-0000-4000-8000-000000000004', 'TEST-RETURN-RESTOCK-DAMAGED', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 1000, 0, 1000, 'PHP', '{"full_name":"Test Buyer","line1":"1 Test St","city":"Manila","postal_code":"1000","country":"PH"}', 'delivered', 'cod', 'paid')
on conflict (id) do nothing;

insert into public.order_items (id, order_id, product_id, variant_id, product_title, quantity, unit_price_cents, subtotal_cents)
values
  ('d4000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000001', 'd2000000-0000-4000-8000-000000000001', null, 'Rollback first item', 2, 1000, 2000),
  ('d4000000-0000-4000-8000-000000000002', 'd3000000-0000-4000-8000-000000000001', 'd2000000-0000-4000-8000-000000000002', null, 'Rollback missing item', 1, 1000, 1000),
  ('d4000000-0000-4000-8000-000000000003', 'd3000000-0000-4000-8000-000000000002', 'd2000000-0000-4000-8000-000000000003', 'd6000000-0000-4000-8000-000000000001', 'Legacy missing item', 1, 1000, 1000),
  ('d4000000-0000-4000-8000-000000000004', 'd3000000-0000-4000-8000-000000000003', 'd2000000-0000-4000-8000-000000000004', null, 'Successful item', 2, 1000, 2000),
  ('d4000000-0000-4000-8000-000000000005', 'd3000000-0000-4000-8000-000000000004', 'd2000000-0000-4000-8000-000000000005', null, 'Unsellable item', 1, 1000, 1000)
on conflict (id) do nothing;

insert into public.return_requests (id, order_id, order_item_id, buyer_id, seller_id, shop_id, reason, status)
values
  ('d5000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000001', null, 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Whole-order rollback regression', 'return_shipped'),
  ('d5000000-0000-4000-8000-000000000002', 'd3000000-0000-4000-8000-000000000002', 'd4000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Legacy rollback regression', 'refunded'),
  ('d5000000-0000-4000-8000-000000000003', 'd3000000-0000-4000-8000-000000000003', 'd4000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Successful restock regression', 'return_shipped'),
  ('d5000000-0000-4000-8000-000000000004', 'd3000000-0000-4000-8000-000000000004', 'd4000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Unsellable condition regression', 'return_shipped'),
  ('d5000000-0000-4000-8000-000000000005', 'd3000000-0000-4000-8000-000000000002', 'd4000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'Single-item shipping-path regression', 'return_shipped')
on conflict (id) do nothing;

-- Keep the first whole-order item present and remove only the later item row.
-- The helper orders items by id so this proves that the first stock update and
-- ledger insert are both rolled back when a later row cannot be restocked.
delete from public.inventory
where product_id = 'd2000000-0000-4000-8000-000000000002';
delete from public.inventory
where variant_id = 'd6000000-0000-4000-8000-000000000001';

set local role authenticated;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select extensions.throws_ok(
  $$select public.record_return_received('d5000000-0000-4000-8000-000000000001', 'sellable', null)$$,
  '23514', null,
  'whole-order return fails when a later item has no inventory row'
);

reset role;
select extensions.is(
  (select quantity from public.inventory where product_id = 'd2000000-0000-4000-8000-000000000001' and variant_id is null),
  0,
  'earlier whole-order item stock update is rolled back'
);
select extensions.is(
  (select count(*)::integer from public.inventory where product_id = 'd2000000-0000-4000-8000-000000000002'),
  0,
  'missing whole-order inventory row is not recreated'
);
select extensions.is(
  (select count(*)::integer from public.stock_adjustments where related_order_id = 'd3000000-0000-4000-8000-000000000001' and reason = 'return_restock'),
  0,
  'whole-order rollback removes earlier return-restock ledger entries'
);
select extensions.is(
  (select status::text from public.return_requests where id = 'd5000000-0000-4000-8000-000000000001'),
  'return_shipped',
  'failed whole-order receipt leaves return retryable'
);
select extensions.is(
  (select restocked_at from public.return_requests where id = 'd5000000-0000-4000-8000-000000000001'),
  null::timestamptz,
  'failed whole-order receipt does not set restocked_at'
);

set local role authenticated;
select extensions.throws_ok(
  $$select public.record_return_item_condition('d5000000-0000-4000-8000-000000000002', 'not_sellable', null)$$,
  '22023', null,
  'legacy unsellable inspection requires a note'
);
select extensions.throws_ok(
  $$select public.record_return_received('d5000000-0000-4000-8000-000000000005', 'sellable', null)$$,
  '23514', null,
  'single-item return-shipping path fails when its variant inventory row is missing'
);
reset role;
select extensions.is(
  (select status::text from public.return_requests where id = 'd5000000-0000-4000-8000-000000000005'),
  'return_shipped',
  'failed single-item receipt leaves return retryable'
);
select extensions.is(
  (select restocked_at from public.return_requests where id = 'd5000000-0000-4000-8000-000000000005'),
  null::timestamptz,
  'failed single-item receipt does not set restocked_at'
);

set local role authenticated;
select extensions.throws_ok(
  $$select public.record_return_item_condition('d5000000-0000-4000-8000-000000000002', 'sellable', null)$$,
  '23514', null,
  'legacy refunded-return path fails when its inventory row is missing'
);
reset role;
select extensions.is(
  (select restocked_at from public.return_requests where id = 'd5000000-0000-4000-8000-000000000002'),
  null::timestamptz,
  'failed legacy condition recording does not set restocked_at'
);
select extensions.is(
  (select condition_recorded_by from public.return_requests where id = 'd5000000-0000-4000-8000-000000000002'),
  null::uuid,
  'failed legacy condition recording does not record a completed inspection'
);
select extensions.is(
  (select count(*)::integer from public.inventory where variant_id = 'd6000000-0000-4000-8000-000000000001'),
  0,
  'missing legacy variant inventory row is not recreated'
);
set local role authenticated;
select extensions.lives_ok(
  $$select public.record_return_item_condition('d5000000-0000-4000-8000-000000000002', 'not_sellable', 'variant arrived damaged')$$,
  'legacy unsellable return accepts an inspection note'
);
reset role;
select extensions.is(
  (select condition_note from public.return_requests where id = 'd5000000-0000-4000-8000-000000000002'),
  'variant arrived damaged',
  'legacy unsellable inspection note is stored'
);
select extensions.ok(
  (select marked_unsellable_at is not null and restocked_at is null from public.return_requests where id = 'd5000000-0000-4000-8000-000000000002'),
  'legacy unsellable return is recorded without restocking'
);

set local role authenticated;
select extensions.throws_ok(
  $$select public.record_return_received('d5000000-0000-4000-8000-000000000004', 'not_sellable', null)$$,
  '22023', null,
  'return-shipping unsellable inspection requires a note'
);
select extensions.lives_ok(
  $$select public.record_return_received('d5000000-0000-4000-8000-000000000003', 'sellable', 'received in good condition')$$,
  'normal sellable return still completes successfully'
);
reset role;
select extensions.is(
  (select quantity from public.inventory where product_id = 'd2000000-0000-4000-8000-000000000004' and variant_id is null),
  2,
  'successful sellable return adds the order-item quantity'
);
select extensions.is(
  (select count(*)::integer from public.stock_adjustments where related_order_id = 'd3000000-0000-4000-8000-000000000003' and product_id = 'd2000000-0000-4000-8000-000000000004' and reason = 'return_restock' and delta = 2 and previous_quantity = 0 and new_quantity = 2),
  1,
  'successful sellable return writes matching stock audit entry'
);
select extensions.ok(
  (select status = 'return_received' and restocked_at is not null from public.return_requests where id = 'd5000000-0000-4000-8000-000000000003'),
  'successful sellable return records receipt and restock'
);

set local role authenticated;
select extensions.lives_ok(
  $$select public.record_return_received('d5000000-0000-4000-8000-000000000004', 'not_sellable', 'damaged on arrival')$$,
  'unsellable return can still be recorded'
);
reset role;
select extensions.is(
  (select quantity from public.inventory where product_id = 'd2000000-0000-4000-8000-000000000005' and variant_id is null),
  0,
  'unsellable return does not increase inventory'
);
select extensions.ok(
  (select status = 'return_received' and marked_unsellable_at is not null and restocked_at is null from public.return_requests where id = 'd5000000-0000-4000-8000-000000000004'),
  'unsellable return is recorded without a restock timestamp'
);
select extensions.is(
  (select condition_note from public.return_requests where id = 'd5000000-0000-4000-8000-000000000004'),
  'damaged on arrival',
  'return-shipping inspection note is stored'
);
select extensions.is(
  (select count(*)::integer from public.stock_adjustments where related_order_id = 'd3000000-0000-4000-8000-000000000004' and reason = 'return_restock'),
  0,
  'unsellable return creates no return-restock ledger entry'
);

select * from extensions.finish();
rollback;
