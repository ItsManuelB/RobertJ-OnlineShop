begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(8);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('e0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'pod-seller@test.invalid', '', now(), '{}', '{}', now(), now()),
  ('e0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'pod-buyer@test.invalid', '', now(), '{}', '{}', now(), now()),
  ('e0000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'pod-other-seller@test.invalid', '', now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, role, full_name, is_active)
values
  ('e0000000-0000-4000-8000-000000000001', 'seller', 'POD Seller', true),
  ('e0000000-0000-4000-8000-000000000002', 'buyer', 'POD Buyer', true),
  ('e0000000-0000-4000-8000-000000000003', 'seller', 'Other Seller', true)
on conflict (id) do update set role = excluded.role, is_active = excluded.is_active;

insert into public.shops (id, name, slug, active)
values ('e1000000-0000-4000-8000-000000000001', 'POD Test Shop', 'pod-test-shop', true)
on conflict (id) do nothing;

insert into public.shop_users (shop_id, user_id)
values ('e1000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001')
on conflict do nothing;

insert into public.orders (
  id, order_number, buyer_id, seller_id, shop_id, subtotal_cents,
  shipping_fee_cents, total_cents, currency, shipping_address, order_status,
  payment_method, payment_status
)
values
  ('e2000000-0000-4000-8000-000000000001', 'POD-TEST-DELIVERED', 'e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 1000, 0, 1000, 'PHP', '{"full_name":"POD Buyer","line1":"1 Test St","city":"Manila","postal_code":"1000","country":"PH"}', 'delivered', 'cod', 'paid'),
  ('e2000000-0000-4000-8000-000000000002', 'POD-TEST-NOT-DELIVERED', 'e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 1000, 0, 1000, 'PHP', '{"full_name":"POD Buyer","line1":"1 Test St","city":"Manila","postal_code":"1000","country":"PH"}', 'shipped', 'cod', 'pending')
on conflict (id) do nothing;

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select extensions.is(
  (public.record_order_delivery_proof('e2000000-0000-4000-8000-000000000001', 'Test Recipient')).recipient_name,
  'Test Recipient',
  'authorized shop seller records recipient name'
);
select extensions.is(
  (public.record_order_delivery_proof('e2000000-0000-4000-8000-000000000001', 'Replacement Name')).recipient_name,
  'Test Recipient',
  'retries do not overwrite the original proof'
);
select extensions.is(
  (select recorded_by from public.order_delivery_proofs where order_id = 'e2000000-0000-4000-8000-000000000001'),
  'e0000000-0000-4000-8000-000000000001'::uuid,
  'database records the authenticated actor'
);
select extensions.is(
  (select buyer_confirmed_received_at from public.orders where id = 'e2000000-0000-4000-8000-000000000001'),
  null::timestamptz,
  'seller proof does not impersonate buyer receipt confirmation'
);

select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select extensions.is(
  (select count(*) from public.order_delivery_proofs where order_id = 'e2000000-0000-4000-8000-000000000001'),
  1::bigint,
  'buyer can read delivery proof for own order'
);
select extensions.throws_ok(
  $$select public.record_order_delivery_proof('e2000000-0000-4000-8000-000000000001', 'Forged Recipient')$$,
  '42501', null,
  'buyer cannot create delivery proof'
);

select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select extensions.throws_ok(
  $$select public.record_order_delivery_proof('e2000000-0000-4000-8000-000000000001', 'Cross Shop Recipient')$$,
  '42501', null,
  'seller from another shop cannot create delivery proof'
);

select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select extensions.throws_ok(
  $$select public.record_order_delivery_proof('e2000000-0000-4000-8000-000000000002', 'Early Recipient')$$,
  '23514', null,
  'proof cannot be recorded before delivery'
);

select * from extensions.finish();
rollback;
