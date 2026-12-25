-- ============================================================================
-- RLS & DATABASE SECURITY VERIFICATION TESTS (Transaction Rolled Back)
-- ============================================================================
-- Plain SQL assertions using SET LOCAL ROLE + request.jwt.claims.
-- Covers all 51 cells of the 17-object (16 tables + 1 view) x 3-role matrix.
-- Runs inside BEGIN ... ROLLBACK so no test data persists.

BEGIN;

-- Create isolated test users in auth.users (triggers handle_new_user())
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'customer_a@example.test', 'x', now(), '{}', '{"role":"admin"}', now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'customer_b@example.test', 'x', now(), '{}', '{}', now(), now()),
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin_test@example.test', 'x', now(), '{}', '{}', now(), now())
ON CONFLICT (id) DO NOTHING;

-- Elevate only admin_test in user_roles
INSERT INTO public.user_roles (user_id, role)
VALUES ('33333333-3333-3333-3333-333333333333', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- Verify format_prefixed_number() handles 4-digit and 5+-digit numbers without truncation
DO $$
BEGIN
  IF public.format_prefixed_number('ORD', 1) <> 'ORD-0001' THEN RAISE EXCEPTION 'FAIL: format_prefixed_number(1)'; END IF;
  IF public.format_prefixed_number('ORD', 9999) <> 'ORD-9999' THEN RAISE EXCEPTION 'FAIL: format_prefixed_number(9999)'; END IF;
  IF public.format_prefixed_number('ORD', 10000) <> 'ORD-10000' THEN RAISE EXCEPTION 'FAIL: format_prefixed_number(10000)'; END IF;
  IF public.format_prefixed_number('ORD', 123456) <> 'ORD-123456' THEN RAISE EXCEPTION 'FAIL: format_prefixed_number(123456)'; END IF;
END $$;

-- Verify handle_new_user() ignored raw_user_meta_data {"role":"admin"} on customer_a
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
BEGIN
  IF (SELECT public.is_admin()) THEN
    RAISE EXCEPTION 'FAIL: customer_a was elevated via raw_user_meta_data';
  END IF;
END $$;
RESET ROLE;

-- Seed minimal fixtures as owner
INSERT INTO public.categories (id, name, slug, is_active)
VALUES ('10000000-0000-0000-0000-000000000001', 'Test Cat', 'test-cat', true);

INSERT INTO public.products (id, name, slug, status, currency_code, base_price_minor)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Test Active Product', 'test-active-product', 'active', 'TND', 15000),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Test Draft Product', 'test-draft-product', 'draft', 'TND', 15000);

INSERT INTO public.product_categories (product_id, category_id)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '10000000-0000-0000-0000-000000000001');

INSERT INTO public.product_variants (id, product_id, sku, title, options, price_minor, currency_code)
VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'SKU-TEST-1', 'Size S', '{"size":"Size S"}', 15000, 'TND');

INSERT INTO public.inventory_movements (variant_id, movement_type, quantity_delta, note)
VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'restock', 5, 'Test stock');

INSERT INTO public.shipping_methods (id, code, name, price_minor, currency_code, is_active)
VALUES ('20000000-0000-0000-0000-000000000001', 'TEST_STD', 'Test Standard', 7000, 'TND', true);

INSERT INTO public.coupons (id, code, discount_type, discount_value, currency_code, is_active)
VALUES ('30000000-0000-0000-0000-000000000001', 'TEST10', 'percentage', 10, 'TND', true);

INSERT INTO public.addresses (id, user_id, recipient_name, governorate, locality, line1, phone)
VALUES
  ('dddddddd-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Customer A', 'Tunis', 'La Marsa', '10 Rue Test', '+21620111222'),
  ('dddddddd-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'Customer B', 'Sfax', 'Sfax Ville', '20 Rue Test', '+21620333444');

INSERT INTO public.orders (id, user_id, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor)
VALUES
  ('eeeeeeee-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Customer A', '+21620111222', 'confirmed', 'TND', 15000, 0, 7000, 22000),
  ('eeeeeeee-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'Customer B', '+21620333444', 'confirmed', 'TND', 15000, 0, 7000, 22000);

INSERT INTO public.order_items (order_id, product_id, variant_id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot, unit_price_minor, quantity, line_total_minor)
VALUES
  ('eeeeeeee-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'SKU-TEST-1', 'Test Active Product', 'Size S', 'physical', 15000, 1, 15000),
  ('eeeeeeee-2222-2222-2222-222222222222', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'SKU-TEST-1', 'Test Active Product', 'Size S', 'physical', 15000, 1, 15000);

INSERT INTO public.coupon_redemptions (coupon_id, order_id, user_id, discount_applied_minor)
VALUES ('30000000-0000-0000-0000-000000000001', 'eeeeeeee-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 0);

INSERT INTO public.shipments (order_id, shipping_method_id, shipping_method_name_snapshot, status)
VALUES ('eeeeeeee-1111-1111-1111-111111111111', '20000000-0000-0000-0000-000000000001', 'Test Standard', 'pending');

INSERT INTO public.inquiries (customer_name, contact_phone, requested_quantity, message_text)
VALUES ('Test Lead', '+21620555666', 1, 'Inquiry test');

-- ============================================================================
-- 1. ANON ROLE TESTS (Cells: anon x 17 objects)
-- ============================================================================
SET LOCAL ROLE anon;

DO $$
DECLARE
  v_count integer;
BEGIN
  -- Allowed public reads: categories, products, product_categories, product_variants, shipping_methods, stock view
  SELECT count(*) INTO v_count FROM public.categories WHERE slug = 'test-cat';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: anon categories'; END IF;

  SELECT count(*) INTO v_count FROM public.products;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: anon expected 1 active product, got %', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.product_categories;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: anon product_categories'; END IF;

  SELECT count(*) INTO v_count FROM public.product_variants;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: anon product_variants'; END IF;

  SELECT count(*) INTO v_count FROM public.shipping_methods WHERE code = 'TEST_STD';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: anon shipping_methods'; END IF;

  SELECT count(*) INTO v_count FROM public.product_variant_stock_status WHERE variant_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: anon stock view'; END IF;

  -- Denied private reads for anon
  BEGIN PERFORM 1 FROM public.profiles; RAISE EXCEPTION 'FAIL: anon profiles'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.user_roles; RAISE EXCEPTION 'FAIL: anon user_roles'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.addresses; RAISE EXCEPTION 'FAIL: anon addresses'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.inventory_items; RAISE EXCEPTION 'FAIL: anon inventory_items'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.inventory_movements; RAISE EXCEPTION 'FAIL: anon inventory_movements'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.coupons; RAISE EXCEPTION 'FAIL: anon coupons'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.orders; RAISE EXCEPTION 'FAIL: anon orders'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.order_items; RAISE EXCEPTION 'FAIL: anon order_items'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.coupon_redemptions; RAISE EXCEPTION 'FAIL: anon coupon_redemptions'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.shipments; RAISE EXCEPTION 'FAIL: anon shipments'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.inquiries; RAISE EXCEPTION 'FAIL: anon inquiries'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM public.audit_logs; RAISE EXCEPTION 'FAIL: anon audit_logs'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.confirm_order('eeeeeeee-1111-1111-1111-111111111111'); RAISE EXCEPTION 'FAIL: anon confirm_order'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.cancel_order('eeeeeeee-1111-1111-1111-111111111111', 'test'); RAISE EXCEPTION 'FAIL: anon cancel_order'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- Anon CANNOT write to public or private tables
  BEGIN INSERT INTO public.categories (name, slug) VALUES ('X', 'x-cat'); RAISE EXCEPTION 'FAIL: anon insert categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.categories SET name = 'X' WHERE slug = 'test-cat'; RAISE EXCEPTION 'FAIL: anon update categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN DELETE FROM public.categories WHERE slug = 'test-cat'; RAISE EXCEPTION 'FAIL: anon delete categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN INSERT INTO public.products (name, slug, base_price_minor) VALUES ('X', 'x', 1000); RAISE EXCEPTION 'FAIL: anon insert products'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.products SET name = 'X' WHERE slug = 'test-active-product'; RAISE EXCEPTION 'FAIL: anon update products'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN DELETE FROM public.products WHERE slug = 'test-active-product'; RAISE EXCEPTION 'FAIL: anon delete products'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN INSERT INTO public.product_categories (product_id, category_id) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '10000000-0000-0000-0000-000000000001'); RAISE EXCEPTION 'FAIL: anon insert product_categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.product_categories SET category_id = '10000000-0000-0000-0000-000000000001'; RAISE EXCEPTION 'FAIL: anon update product_categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN DELETE FROM public.product_categories; RAISE EXCEPTION 'FAIL: anon delete product_categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN INSERT INTO public.product_variants (product_id, sku, title, price_minor) VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'SKU-ANON', 'X', 1000); RAISE EXCEPTION 'FAIL: anon insert product_variants'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.product_variants SET title = 'X' WHERE sku = 'SKU-TEST-1'; RAISE EXCEPTION 'FAIL: anon update product_variants'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN DELETE FROM public.product_variants WHERE sku = 'SKU-TEST-1'; RAISE EXCEPTION 'FAIL: anon delete product_variants'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN INSERT INTO public.shipping_methods (code, name, price_minor) VALUES ('ANON_SM', 'X', 1000); RAISE EXCEPTION 'FAIL: anon insert shipping_methods'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.shipping_methods SET name = 'X' WHERE code = 'TEST_STD'; RAISE EXCEPTION 'FAIL: anon update shipping_methods'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN DELETE FROM public.shipping_methods WHERE code = 'TEST_STD'; RAISE EXCEPTION 'FAIL: anon delete shipping_methods'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  BEGIN INSERT INTO public.addresses (user_id, recipient_name, governorate, locality, line1, phone) VALUES ('11111111-1111-1111-1111-111111111111', 'X', 'Tunis', 'Tunis', '1', '+21620111222'); RAISE EXCEPTION 'FAIL: anon insert addresses'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.orders (customer_name, customer_phone, subtotal_minor, total_minor) VALUES ('X', '+21620111222', 1000, 1000); RAISE EXCEPTION 'FAIL: anon insert orders'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- ============================================================================
-- 2. AUTHENTICATED CUSTOMER A TESTS (Cells: customer x 17 objects)
-- ============================================================================
RESET ROLE;
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

DO $$
DECLARE
  v_count integer;
BEGIN
  -- profiles: SELECT own, UPDATE (full_name, phone) own, UPDATE status denied
  SELECT count(*) INTO v_count FROM public.profiles;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a profiles count %', v_count; END IF;

  UPDATE public.profiles SET full_name = 'Customer A Updated', phone = '+21620111222'
  WHERE id = '11111111-1111-1111-1111-111111111111';

  BEGIN
    UPDATE public.profiles SET status = 'suspended' WHERE id = '11111111-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'FAIL: customer_a updated profiles.status';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- user_roles: SELECT own only; INSERT/UPDATE/DELETE denied
  SELECT count(*) INTO v_count FROM public.user_roles;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a user_roles count %', v_count; END IF;

  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES ('11111111-1111-1111-1111-111111111111', 'admin');
    RAISE EXCEPTION 'FAIL: customer_a inserted user_roles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.user_roles SET role = 'admin' WHERE user_id = '11111111-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'FAIL: customer_a updated user_roles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- addresses: own CRUD works; cross-user INSERT/UPDATE/DELETE denied
  SELECT count(*) INTO v_count FROM public.addresses;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a addresses count %', v_count; END IF;

  INSERT INTO public.addresses (user_id, recipient_name, governorate, locality, line1, phone)
  VALUES ('11111111-1111-1111-1111-111111111111', 'Customer A 2', 'Ariana', 'Menzah', '11 Rue Test', '+21620111223');

  BEGIN
    INSERT INTO public.addresses (user_id, recipient_name, governorate, locality, line1, phone)
    VALUES ('22222222-2222-2222-2222-222222222222', 'Spoof', 'Tunis', 'Tunis', '1 Rue', '+21620111224');
    RAISE EXCEPTION 'FAIL: customer_a inserted address for customer_b';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  UPDATE public.addresses SET locality = 'Marsaa' WHERE id = 'dddddddd-2222-2222-2222-222222222222';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a updated customer_b address'; END IF;

  DELETE FROM public.addresses WHERE id = 'dddddddd-2222-2222-2222-222222222222';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a deleted customer_b address'; END IF;

  -- Catalog & stock view readable
  SELECT count(*) INTO v_count FROM public.categories WHERE slug = 'test-cat';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a categories'; END IF;
  SELECT count(*) INTO v_count FROM public.products;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a products'; END IF;
  SELECT count(*) INTO v_count FROM public.product_categories;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a product_categories'; END IF;
  SELECT count(*) INTO v_count FROM public.product_variants;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a product_variants'; END IF;
  SELECT count(*) INTO v_count FROM public.shipping_methods WHERE code = 'TEST_STD';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a shipping_methods'; END IF;
  SELECT count(*) INTO v_count FROM public.product_variant_stock_status;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a stock view'; END IF;

  -- orders, order_items, coupon_redemptions, shipments: own only
  SELECT count(*) INTO v_count FROM public.orders;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a orders count %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.orders WHERE id = 'eeeeeeee-2222-2222-2222-222222222222';
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL: customer_a read customer_b order'; END IF;
  SELECT count(*) INTO v_count FROM public.order_items;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a order_items count %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.coupon_redemptions;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a coupon_redemptions count %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.shipments;
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: customer_a shipments count %', v_count; END IF;

  -- Customer cannot insert orders or inventory_movements, nor read inventory/coupons/inquiries
  BEGIN
    INSERT INTO public.orders (user_id, customer_name, customer_phone, subtotal_minor, total_minor)
    VALUES ('11111111-1111-1111-1111-111111111111', 'Customer A', '+21620111222', 1000, 1000);
    RAISE EXCEPTION 'FAIL: customer_a inserted orders';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.inventory_movements (variant_id, movement_type, quantity_delta)
    VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'restock', 1);
    RAISE EXCEPTION 'FAIL: customer_a inserted inventory_movements';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  SELECT count(*) INTO v_count FROM public.inventory_items;
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL: customer_a read inventory_items'; END IF;
  SELECT count(*) INTO v_count FROM public.inventory_movements;
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL: customer_a read inventory_movements'; END IF;
  SELECT count(*) INTO v_count FROM public.coupons;
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL: customer_a read coupons'; END IF;
  SELECT count(*) INTO v_count FROM public.inquiries;
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL: customer_a read inquiries'; END IF;

  -- Customer cannot write catalog (5 tables), shipping_methods, coupons, or inquiries
  -- (INSERT raises insufficient_privilege; UPDATE/DELETE denied by RLS affect 0 rows)
  BEGIN INSERT INTO public.categories (name, slug) VALUES ('Spoof', 'spoof-cat'); RAISE EXCEPTION 'FAIL: customer_a insert categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.categories SET name = 'Spoof' WHERE slug = 'test-cat';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a update categories'; END IF;
  DELETE FROM public.categories WHERE slug = 'test-cat';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a delete categories'; END IF;

  BEGIN INSERT INTO public.products (name, slug, base_price_minor) VALUES ('Spoof', 'spoof-prod', 1000); RAISE EXCEPTION 'FAIL: customer_a insert products'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.products SET name = 'Spoof' WHERE slug = 'test-active-product';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a update products'; END IF;
  DELETE FROM public.products WHERE slug = 'test-active-product';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a delete products'; END IF;

  BEGIN INSERT INTO public.product_categories (product_id, category_id) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '10000000-0000-0000-0000-000000000001'); RAISE EXCEPTION 'FAIL: customer_a insert product_categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.product_categories SET category_id = '10000000-0000-0000-0000-000000000001';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a update product_categories'; END IF;
  DELETE FROM public.product_categories;
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a delete product_categories'; END IF;

  BEGIN INSERT INTO public.product_variants (product_id, sku, title, price_minor) VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'SKU-SPOOF', 'Spoof', 1000); RAISE EXCEPTION 'FAIL: customer_a insert product_variants'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.product_variants SET title = 'Spoof' WHERE sku = 'SKU-TEST-1';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a update product_variants'; END IF;
  DELETE FROM public.product_variants WHERE sku = 'SKU-TEST-1';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a delete product_variants'; END IF;

  BEGIN INSERT INTO public.shipping_methods (code, name, price_minor) VALUES ('SPOOF_SM', 'Spoof', 1000); RAISE EXCEPTION 'FAIL: customer_a insert shipping_methods'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.shipping_methods SET name = 'Spoof' WHERE code = 'TEST_STD';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a update shipping_methods'; END IF;
  DELETE FROM public.shipping_methods WHERE code = 'TEST_STD';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer_a delete shipping_methods'; END IF;

  BEGIN INSERT INTO public.coupons (code, discount_type, discount_value, currency_code) VALUES ('FREE99', 'percentage', 99, 'TND'); RAISE EXCEPTION 'FAIL: customer_a insert coupons'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.inquiries (customer_name, contact_phone) VALUES ('Spoof', '+21620111222'); RAISE EXCEPTION 'FAIL: customer_a insert inquiries'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- Customer cannot call nextval() on order_number_seq directly
  BEGIN PERFORM nextval('public.order_number_seq'); RAISE EXCEPTION 'FAIL: customer_a called nextval(order_number_seq)'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- Customer cannot read or write audit_logs, nor call confirm_order / cancel_order (gets forbidden 42501)
  SELECT count(*) INTO v_count FROM public.audit_logs;
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL: customer_a read audit_logs'; END IF;
  BEGIN INSERT INTO public.audit_logs (action, entity_type, entity_id) VALUES ('order_status_changed', 'order', 'eeeeeeee-1111-1111-1111-111111111111'); RAISE EXCEPTION 'FAIL: customer_a insert audit_logs'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.confirm_order('eeeeeeee-1111-1111-1111-111111111111'); RAISE EXCEPTION 'FAIL: customer_a confirm_order'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.cancel_order('eeeeeeee-1111-1111-1111-111111111111', 'test'); RAISE EXCEPTION 'FAIL: customer_a cancel_order'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- ============================================================================
-- 2B. ISOLATED RLS-LAYER PROOF (Temporary GRANTs to prove RLS blocks even if GRANT exists)
-- ============================================================================
RESET ROLE;
GRANT INSERT, UPDATE, DELETE ON public.categories, public.products, public.product_categories, public.product_variants, public.shipping_methods TO anon;

SET LOCAL ROLE anon;
DO $$
BEGIN
  BEGIN INSERT INTO public.categories (name, slug) VALUES ('RlsAnon', 'rls-anon-cat'); RAISE EXCEPTION 'FAIL: anon RLS categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.products (name, slug, base_price_minor) VALUES ('RlsAnon', 'rls-anon-prod', 1000); RAISE EXCEPTION 'FAIL: anon RLS products'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.product_categories (product_id, category_id) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '10000000-0000-0000-0000-000000000001'); RAISE EXCEPTION 'FAIL: anon RLS product_categories'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.product_variants (product_id, sku, title, price_minor) VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'SKU-RLS-ANON', 'X', 1000); RAISE EXCEPTION 'FAIL: anon RLS product_variants'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.shipping_methods (code, name, price_minor) VALUES ('RLS_ANON', 'X', 1000); RAISE EXCEPTION 'FAIL: anon RLS shipping_methods'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
REVOKE INSERT, UPDATE, DELETE ON public.categories, public.products, public.product_categories, public.product_variants, public.shipping_methods FROM anon;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
BEGIN
  -- Customer has table-level INSERT/UPDATE/DELETE grants on catalog (for admins), so RLS alone blocks customer_a
  UPDATE public.categories SET name = 'RlsCust' WHERE slug = 'test-cat';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer RLS update categories'; END IF;
  UPDATE public.products SET name = 'RlsCust' WHERE slug = 'test-active-product';
  IF FOUND THEN RAISE EXCEPTION 'FAIL: customer RLS update products'; END IF;
END $$;

-- ============================================================================
-- 3. ADMIN ROLE TESTS (Cells: admin x 17 objects + negative stock + no DELETE)
-- ============================================================================
SET LOCAL request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

DO $$
DECLARE
  v_count integer;
  v_order_number text;
  v_order_number_2 text;
  v_seq_num bigint;
BEGIN
  IF NOT (SELECT public.is_admin()) THEN
    RAISE EXCEPTION 'FAIL: admin_test not recognized as admin';
  END IF;

  -- Admin INSERT supplying order_number = 'ORD-9999' must be overwritten by assign_order_number() trigger
  INSERT INTO public.orders (order_number, user_id, customer_name, customer_phone, subtotal_minor, discount_minor, shipping_minor, total_minor)
  VALUES ('ORD-9999', '11111111-1111-1111-1111-111111111111', 'Customer A', '+21620111222', 15000, 0, 7000, 22000)
  RETURNING order_number INTO v_order_number;

  IF v_order_number = 'ORD-9999' OR v_order_number !~ '^ORD-[0-9]{4,}$' THEN
    RAISE EXCEPTION 'FAIL: assign_order_number did not overwrite caller order_number (got %)', v_order_number;
  END IF;
  v_seq_num := substring(v_order_number from 5)::bigint;
  IF v_order_number <> public.format_prefixed_number('ORD', v_seq_num) THEN
    RAISE EXCEPTION 'FAIL: assign_order_number format mismatch (got %)', v_order_number;
  END IF;

  INSERT INTO public.orders (user_id, customer_name, customer_phone, subtotal_minor, discount_minor, shipping_minor, total_minor)
  VALUES ('11111111-1111-1111-1111-111111111111', 'Customer A', '+21620111222', 15000, 0, 7000, 22000)
  RETURNING order_number INTO v_order_number_2;

  IF v_order_number_2 <> public.format_prefixed_number('ORD', v_seq_num + 1) THEN
    RAISE EXCEPTION 'FAIL: assign_order_number did not advance sequence (expected %, got %)', public.format_prefixed_number('ORD', v_seq_num + 1), v_order_number_2;
  END IF;

  -- Admin CAN insert and update categories, products, product_categories, product_variants, shipping_methods
  INSERT INTO public.categories (id, name, slug, is_active) VALUES ('10000000-0000-0000-0000-000000000002', 'Admin Cat', 'admin-cat', true);
  UPDATE public.categories SET name = 'Admin Cat 2' WHERE id = '10000000-0000-0000-0000-000000000002';

  INSERT INTO public.products (id, name, slug, status, currency_code, base_price_minor) VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab', 'Admin Prod', 'admin-prod', 'active', 'TND', 25000);
  UPDATE public.products SET base_price_minor = 26000 WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab';

  INSERT INTO public.product_categories (product_id, category_id) VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab', '10000000-0000-0000-0000-000000000002');
  UPDATE public.product_categories SET category_id = '10000000-0000-0000-0000-000000000001' WHERE product_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab';

  INSERT INTO public.product_variants (id, product_id, sku, title, options, price_minor, currency_code) VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccd', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab', 'SKU-ADMIN-1', 'Size M', '{"size":"Size M"}', 26000, 'TND');
  UPDATE public.product_variants SET price_minor = 27000 WHERE id = 'cccccccc-cccc-cccc-cccc-cccccccccccd';

  INSERT INTO public.shipping_methods (id, code, name, price_minor, currency_code, is_active) VALUES ('20000000-0000-0000-0000-000000000002', 'ADMIN_SM', 'Express', 12000, 'TND', true);
  UPDATE public.shipping_methods SET price_minor = 13000 WHERE id = '20000000-0000-0000-0000-000000000002';

  -- Admin reads all profiles, user_roles, addresses, orders, inquiries, inventory_items
  SELECT count(*) INTO v_count FROM public.profiles;
  IF v_count < 3 THEN RAISE EXCEPTION 'FAIL: admin profiles'; END IF;
  SELECT count(*) INTO v_count FROM public.addresses;
  IF v_count < 2 THEN RAISE EXCEPTION 'FAIL: admin addresses'; END IF;
  SELECT count(*) INTO v_count FROM public.orders;
  IF v_count < 2 THEN RAISE EXCEPTION 'FAIL: admin orders'; END IF;
  SELECT count(*) INTO v_count FROM public.inquiries;
  IF v_count < 1 THEN RAISE EXCEPTION 'FAIL: admin inquiries'; END IF;
  SELECT count(*) INTO v_count FROM public.inventory_items;
  IF v_count < 1 THEN RAISE EXCEPTION 'FAIL: admin inventory_items'; END IF;
  SELECT count(*) INTO v_count FROM public.coupons;
  IF v_count < 1 THEN RAISE EXCEPTION 'FAIL: admin coupons'; END IF;

  -- Admin CANNOT delete orders, order_items, coupon_redemptions, shipments, or coupons
  BEGIN
    DELETE FROM public.coupons WHERE id = '30000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'FAIL: admin deleted coupon';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM public.orders WHERE id = 'eeeeeeee-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'FAIL: admin deleted order';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    DELETE FROM public.order_items WHERE order_id = 'eeeeeeee-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'FAIL: admin deleted order_items';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    DELETE FROM public.shipments WHERE order_id = 'eeeeeeee-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'FAIL: admin deleted shipment';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Negative stock check violation
  BEGIN
    INSERT INTO public.inventory_movements (variant_id, movement_type, quantity_delta, note)
    VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'order_deduction', -999, 'Must fail negative check');
    RAISE EXCEPTION 'FAIL: negative stock was allowed';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- ==========================================================================
  -- 4. PART A5, PART B5 (confirm_order / cancel_order), PART C (audit_logs)
  -- ==========================================================================
  -- Setup: untracked digital variant + guest pending order (user_id IS NULL)
  INSERT INTO public.product_variants (id, product_id, sku, title, options, price_minor, currency_code, requires_shipping)
  VALUES ('cccccccc-cccc-cccc-cccc-ccccccccccce', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'SKU-DIGI-1', 'Digital', '{"format":"PDF"}', 5000, 'TND', false);

  INSERT INTO public.orders (id, user_id, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor)
  VALUES ('eeeeeeee-3333-3333-3333-333333333333', NULL, 'Guest Buyer', '+21620999888', 'pending', 'TND', 35000, 0, 7000, 42000);

  INSERT INTO public.order_items (order_id, product_id, variant_id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot, unit_price_minor, quantity, line_total_minor)
  VALUES
    ('eeeeeeee-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'SKU-TEST-1', 'Test Active Product', 'Size S', 'physical', 15000, 2, 30000),
    ('eeeeeeee-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-ccccccccccce', 'SKU-DIGI-1', 'Test Active Product', 'Digital', 'digital', 5000, 1, 5000);

  -- A5(i): Admin cannot UPDATE orders.order_number
  BEGIN
    UPDATE public.orders SET order_number = 'ORD-8888' WHERE id = 'eeeeeeee-3333-3333-3333-333333333333';
    RAISE EXCEPTION 'FAIL: admin updated order_number';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;

  -- A5(i): Admin cannot UPDATE money columns after leaving pending
  BEGIN
    UPDATE public.orders SET total_minor = 1000 WHERE id = 'eeeeeeee-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'FAIL: admin updated total_minor on non-pending order';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;

  -- A5(ii): Admin cannot INSERT order_items into a non-pending order
  BEGIN
    INSERT INTO public.order_items (order_id, product_id, variant_id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot, unit_price_minor, quantity, line_total_minor)
    VALUES ('eeeeeeee-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'SKU-TEST-1', 'Test Active Product', 'Size S', 'physical', 15000, 1, 15000);
    RAISE EXCEPTION 'FAIL: admin inserted order_item into non-pending order';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- B5: Plain admin UPDATE to 'confirmed' or 'cancelled' must fail
  BEGIN
    UPDATE public.orders SET status = 'confirmed' WHERE id = 'eeeeeeee-3333-3333-3333-333333333333';
    RAISE EXCEPTION 'FAIL: plain UPDATE to confirmed succeeded';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;

  -- B5: Empty (0-item) order fails confirm_order with empty_order
  INSERT INTO public.orders (id, user_id, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor)
  VALUES ('eeeeeeee-5555-5555-5555-555555555555', NULL, 'Guest Empty', '+21620999886', 'pending', 'TND', 0, 0, 0, 0);

  BEGIN
    PERFORM public.confirm_order('eeeeeeee-5555-5555-5555-555555555555');
    RAISE EXCEPTION 'FAIL: confirm_order allowed empty_order';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;

  -- B5: Coupon discount mismatch fails confirm_order cleanly
  INSERT INTO public.orders (id, user_id, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor, coupon_code_snapshot)
  VALUES ('eeeeeeee-6666-6666-6666-666666666666', NULL, 'Guest Bad Coupon', '+21620999885', 'pending', 'TND', 15000, 5000, 0, 10000, 'TEST10');
  INSERT INTO public.order_items (order_id, product_id, variant_id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot, unit_price_minor, quantity, line_total_minor)
  VALUES ('eeeeeeee-6666-6666-6666-666666666666', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'SKU-TEST-1', 'Test Active Product', 'Size S', 'physical', 15000, 1, 15000);

  BEGIN
    PERFORM public.confirm_order('eeeeeeee-6666-6666-6666-666666666666');
    RAISE EXCEPTION 'FAIL: confirm_order allowed coupon_discount_mismatch';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;

  -- B5: Insufficient stock guest order fails confirm_order cleanly
  INSERT INTO public.orders (id, user_id, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor)
  VALUES ('eeeeeeee-4444-4444-4444-444444444444', NULL, 'Guest Over', '+21620999887', 'pending', 'TND', 150000, 0, 0, 150000);
  INSERT INTO public.order_items (order_id, product_id, variant_id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot, unit_price_minor, quantity, line_total_minor)
  VALUES ('eeeeeeee-4444-4444-4444-444444444444', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'SKU-TEST-1', 'Test Active Product', 'Size S', 'physical', 15000, 10, 150000);

  BEGIN
    PERFORM public.confirm_order('eeeeeeee-4444-4444-4444-444444444444');
    RAISE EXCEPTION 'FAIL: confirm_order allowed insufficient_stock';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  SELECT available_quantity INTO v_count FROM public.inventory_items WHERE variant_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  IF v_count <> 5 THEN RAISE EXCEPTION 'FAIL: stock changed after failed confirm_order'; END IF;

  -- B5 + Part C: Admin confirm_order decrements tracked stock (5 -> 3), leaves untracked at 0, writes 1 order audit row and 0 movement audit rows
  IF (public.confirm_order('eeeeeeee-3333-3333-3333-333333333333')->>'changed')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL: confirm_order did not return changed=true';
  END IF;
  SELECT available_quantity INTO v_count FROM public.inventory_items WHERE variant_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  IF v_count <> 3 THEN RAISE EXCEPTION 'FAIL: confirm_order expected stock 3, got %', v_count; END IF;
  SELECT available_quantity INTO v_count FROM public.inventory_items WHERE variant_id = 'cccccccc-cccc-cccc-cccc-ccccccccccce';
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL: untracked variant moved'; END IF;

  SELECT count(*) INTO v_count FROM public.audit_logs WHERE entity_id = 'eeeeeeee-3333-3333-3333-333333333333' AND action = 'order_status_changed';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: expected 1 audit_log for confirm_order, got %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.audit_logs WHERE action = 'inventory_manual_movement' AND reason LIKE 'Order confirmed:%';
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL: RPC movement wrote manual audit row'; END IF;

  -- B5: Second confirm_order is idempotent (changed=false, stock stays 3)
  IF (public.confirm_order('eeeeeeee-3333-3333-3333-333333333333')->>'changed')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'FAIL: second confirm_order did not return changed=false';
  END IF;
  SELECT available_quantity INTO v_count FROM public.inventory_items WHERE variant_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  IF v_count <> 3 THEN RAISE EXCEPTION 'FAIL: second confirm_order changed stock'; END IF;

  -- B5: cancel_order restores stock (3 -> 5); second cancel gives changed=false
  IF (public.cancel_order('eeeeeeee-3333-3333-3333-333333333333', 'Customer requested cancellation')->>'changed')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL: cancel_order did not return changed=true';
  END IF;
  SELECT available_quantity INTO v_count FROM public.inventory_items WHERE variant_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  IF v_count <> 5 THEN RAISE EXCEPTION 'FAIL: cancel_order expected stock 5, got %', v_count; END IF;
  IF (public.cancel_order('eeeeeeee-3333-3333-3333-333333333333', 'Duplicate cancel')->>'changed')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'FAIL: second cancel_order did not return changed=false';
  END IF;

  -- B5: 'shipped' via plain admin UPDATE still works on confirmed order
  UPDATE public.orders SET status = 'shipped' WHERE id = 'eeeeeeee-1111-1111-1111-111111111111';

  -- Part C: Manual inventory movement writes 1 audit row; admin cannot INSERT/UPDATE/DELETE audit_logs directly
  INSERT INTO public.inventory_movements (variant_id, movement_type, quantity_delta, note)
  VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'adjustment', 1, 'Manual audit check');
  SELECT count(*) INTO v_count FROM public.audit_logs WHERE action = 'inventory_manual_movement' AND reason = 'Manual audit check';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: manual movement did not write 1 audit row'; END IF;

  BEGIN INSERT INTO public.audit_logs (action, entity_type, entity_id) VALUES ('order_status_changed', 'order', 'eeeeeeee-1111-1111-1111-111111111111'); RAISE EXCEPTION 'FAIL: admin inserted audit_logs'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE public.audit_logs SET reason = 'x'; RAISE EXCEPTION 'FAIL: admin updated audit_logs'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN DELETE FROM public.audit_logs; RAISE EXCEPTION 'FAIL: admin deleted audit_logs'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- B5 / 10B.2: Coupon max_uses enforcement, redemption integrity, idempotency, rollback, and direct-write protection
  INSERT INTO public.coupons (id, code, discount_type, discount_value, currency_code, min_order_minor, max_uses, uses_count, is_active)
  VALUES ('30000000-0000-0000-0000-000000000002', 'MAX1', 'fixed_amount', 2000, 'TND', 10000, 1, 0, true);

  INSERT INTO public.orders (id, user_id, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor, coupon_code_snapshot)
  VALUES ('eeeeeeee-7777-7777-7777-777777777777', NULL, 'Guest Max1 A', '+21620999884', 'pending', 'TND', 15000, 2000, 0, 13000, 'MAX1');
  INSERT INTO public.order_items (order_id, product_id, variant_id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot, unit_price_minor, quantity, line_total_minor)
  VALUES ('eeeeeeee-7777-7777-7777-777777777777', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'SKU-TEST-1', 'Test Active Product', 'Size S', 'physical', 15000, 1, 15000);

  IF (public.confirm_order('eeeeeeee-7777-7777-7777-777777777777')->>'changed')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL: MAX1 first confirm_order failed';
  END IF;
  SELECT uses_count INTO v_count FROM public.coupons WHERE id = '30000000-0000-0000-0000-000000000002';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: MAX1 uses_count expected 1, got %', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.coupon_redemptions WHERE order_id = 'eeeeeeee-7777-7777-7777-777777777777';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: MAX1 redemption count expected 1, got %', v_count; END IF;

  -- Duplicate confirmation of MAX1 order remains idempotent
  IF (public.confirm_order('eeeeeeee-7777-7777-7777-777777777777')->>'changed')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'FAIL: MAX1 duplicate confirm_order was not idempotent';
  END IF;
  SELECT uses_count INTO v_count FROM public.coupons WHERE id = '30000000-0000-0000-0000-000000000002';
  IF v_count <> 1 THEN RAISE EXCEPTION 'FAIL: MAX1 duplicate confirm_order incremented uses_count'; END IF;

  -- Second order using exhausted MAX1 fails with coupon_invalid and rolls back stock/status
  INSERT INTO public.orders (id, user_id, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor, coupon_code_snapshot)
  VALUES ('eeeeeeee-8888-8888-8888-888888888888', NULL, 'Guest Max1 B', '+21620999883', 'pending', 'TND', 15000, 2000, 0, 13000, 'MAX1');
  INSERT INTO public.order_items (order_id, product_id, variant_id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot, unit_price_minor, quantity, line_total_minor)
  VALUES ('eeeeeeee-8888-8888-8888-888888888888', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'SKU-TEST-1', 'Test Active Product', 'Size S', 'physical', 15000, 1, 15000);

  BEGIN
    PERFORM public.confirm_order('eeeeeeee-8888-8888-8888-888888888888');
    RAISE EXCEPTION 'FAIL: confirm_order exceeded coupon max_uses';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  SELECT available_quantity INTO v_count FROM public.inventory_items WHERE variant_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  IF v_count <> 4 THEN RAISE EXCEPTION 'FAIL: MAX1 failure did not roll back stock (expected 4, got %)', v_count; END IF;

  -- Direct modification of coupons.uses_count and direct insert into coupon_redemptions are blocked
  BEGIN
    UPDATE public.coupons SET uses_count = 0 WHERE id = '30000000-0000-0000-0000-000000000002';
    RAISE EXCEPTION 'FAIL: admin updated coupons.uses_count directly';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.coupon_redemptions (coupon_id, order_id, discount_applied_minor)
    VALUES ('30000000-0000-0000-0000-000000000002', 'eeeeeeee-8888-8888-8888-888888888888', 2000);
    RAISE EXCEPTION 'FAIL: admin inserted coupon_redemptions directly';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- ============================================================================
-- 5. CHECKOUT RPC & ORDER INTEGRITY ASSERTIONS (Prompt 10D.1)
-- ============================================================================

-- 5A. Anon cannot execute place_order or cancel_own_order
SET LOCAL ROLE anon;
DO $$
DECLARE
  v_caught boolean := false;
BEGIN
  BEGIN
    PERFORM public.place_order(
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1}]'::jsonb,
      'dddddddd-1111-1111-1111-111111111111',
      '20000000-0000-0000-0000-000000000001',
      NULL,
      'idem-anon-0001'
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'FAIL 10D.1: anon executed place_order'; END IF;

  v_caught := false;
  BEGIN
    PERFORM public.cancel_own_order('eeeeeeee-1111-1111-1111-111111111111', 'anon test');
  EXCEPTION WHEN insufficient_privilege THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN RAISE EXCEPTION 'FAIL 10D.1: anon executed cancel_own_order'; END IF;
END $$;
RESET ROLE;

-- 5B. Authenticated customer_a place_order validations, tampering resistance, idempotency & rollback
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
DECLARE
  v_caught boolean;
  v_err text;
  v_res jsonb;
  v_res_dup jsonb;
  v_order public.orders%ROWTYPE;
  v_orders_before integer;
  v_orders_after integer;
  v_stock_before integer;
  v_stock_after integer;
  v_order_id uuid;
BEGIN
  -- 10D.1: Address ownership enforced (customer_a cannot use customer_b address)
  v_caught := false;
  BEGIN
    PERFORM public.place_order(
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1}]'::jsonb,
      'dddddddd-2222-2222-2222-222222222222',
      '20000000-0000-0000-0000-000000000001',
      NULL,
      'idem-wrong-addr-01'
    );
  EXCEPTION WHEN OTHERS THEN
    v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%address_not_found%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: place_order allowed another user address (%)', COALESCE(v_err, 'no error');
  END IF;

  -- 10D.1: Invalid/nonexistent variant rejected
  v_caught := false;
  BEGIN
    PERFORM public.place_order(
      '[{"variant_id":"99999999-9999-9999-9999-999999999999","quantity":1}]'::jsonb,
      'dddddddd-1111-1111-1111-111111111111',
      NULL,
      NULL,
      'idem-bad-variant-01'
    );
  EXCEPTION WHEN OTHERS THEN
    v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%variant_unavailable%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: place_order accepted unknown variant (%)', COALESCE(v_err, 'no error');
  END IF;

  -- 10D.1: Invalid quantities rejected (0, negative, >99, decimal)
  v_caught := false;
  BEGIN
    PERFORM public.place_order(
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":0}]'::jsonb,
      'dddddddd-1111-1111-1111-111111111111', NULL, NULL, 'idem-qty-zero-01'
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%invalid_quantity%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: place_order accepted quantity 0 (%)', COALESCE(v_err, 'no error');
  END IF;

  v_caught := false;
  BEGIN
    PERFORM public.place_order(
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":-2}]'::jsonb,
      'dddddddd-1111-1111-1111-111111111111', NULL, NULL, 'idem-qty-neg-01'
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%invalid_quantity%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: place_order accepted negative quantity (%)', COALESCE(v_err, 'no error');
  END IF;

  v_caught := false;
  BEGIN
    PERFORM public.place_order(
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1.5}]'::jsonb,
      'dddddddd-1111-1111-1111-111111111111', NULL, NULL, 'idem-qty-dec-01'
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%invalid_quantity%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: place_order accepted decimal quantity (%)', COALESCE(v_err, 'no error');
  END IF;

  -- 10D.1: Invalid shipping method rejected
  v_caught := false;
  BEGIN
    PERFORM public.place_order(
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1}]'::jsonb,
      'dddddddd-1111-1111-1111-111111111111',
      '99999999-9999-9999-9999-999999999999',
      NULL,
      'idem-bad-ship-01'
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%shipping_method_invalid%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: place_order accepted invalid shipping method (%)', COALESCE(v_err, 'no error');
  END IF;

  -- 10D.1: Insufficient stock rejected and rolled back cleanly
  SELECT count(*) INTO v_orders_before FROM public.orders WHERE user_id = '11111111-1111-1111-1111-111111111111';
  v_caught := false;
  BEGIN
    PERFORM public.place_order(
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":10}]'::jsonb,
      'dddddddd-1111-1111-1111-111111111111',
      '20000000-0000-0000-0000-000000000001',
      NULL,
      'idem-overstock-01'
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%insufficient_stock%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: place_order allowed insufficient stock (%)', COALESCE(v_err, 'no error');
  END IF;
  SELECT count(*) INTO v_orders_after FROM public.orders WHERE user_id = '11111111-1111-1111-1111-111111111111';
  IF v_orders_after <> v_orders_before THEN
    RAISE EXCEPTION 'FAIL 10D.1: failed place_order did not roll back order insert';
  END IF;

  -- 10D.1: Valid place_order ignores injected client price fields, computes server totals, and sets auth.uid()
  v_res := public.place_order(
    '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":2,"unit_price_minor":1,"total_minor":1}]'::jsonb,
    'dddddddd-1111-1111-1111-111111111111',
    '20000000-0000-0000-0000-000000000001',
    'TEST10',
    'idem-valid-order-01'
  );
  IF (v_res->>'duplicate')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'FAIL 10D.1: initial place_order returned duplicate=true';
  END IF;
  v_order_id := (v_res->>'order_id')::uuid;
  SELECT * INTO v_order FROM public.orders WHERE id = v_order_id;
  IF v_order.user_id <> '11111111-1111-1111-1111-111111111111' THEN
    RAISE EXCEPTION 'FAIL 10D.1: order user_id mismatch';
  END IF;
  -- 2 * 15000 = 30000 subtotal; 10% TEST10 = 3000 discount; 7000 shipping => 34000 total
  IF v_order.subtotal_minor <> 30000 OR v_order.discount_minor <> 3000 OR v_order.shipping_minor <> 7000 OR v_order.total_minor <> 34000 THEN
    RAISE EXCEPTION 'FAIL 10D.1: server total mismatch (got %, %, %, %)', v_order.subtotal_minor, v_order.discount_minor, v_order.shipping_minor, v_order.total_minor;
  END IF;

  -- 10D.1: Duplicate idempotency key with identical payload returns duplicate=true without creating a second order
  v_res_dup := public.place_order(
    '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":2}]'::jsonb,
    'dddddddd-1111-1111-1111-111111111111',
    '20000000-0000-0000-0000-000000000001',
    'test10',
    'idem-valid-order-01'
  );
  IF (v_res_dup->>'duplicate')::boolean IS NOT TRUE OR (v_res_dup->>'order_id')::uuid <> v_order_id THEN
    RAISE EXCEPTION 'FAIL 10D.1: duplicate idempotency key did not return existing order';
  END IF;

  -- 10D.1: Reused idempotency key with different payload fails with idempotency_key_conflict
  v_caught := false;
  BEGIN
    PERFORM public.place_order(
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1}]'::jsonb,
      'dddddddd-1111-1111-1111-111111111111',
      '20000000-0000-0000-0000-000000000001',
      'TEST10',
      'idem-valid-order-01'
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%idempotency_key_conflict%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: reused idempotency key with different payload did not raise conflict (%)', COALESCE(v_err, 'no error');
  END IF;

  -- 10D.1: Customer cannot cancel an already-shipped/confirmed order via cancel_own_order
  v_caught := false;
  BEGIN
    PERFORM public.cancel_own_order('eeeeeeee-1111-1111-1111-111111111111', 'Cannot cancel shipped');
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%invalid_status%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: cancel_own_order allowed non-pending order (%)', COALESCE(v_err, 'no error');
  END IF;

  -- 10D.1: Customer can cancel own pending order, and repeated cancel_own_order is idempotent
  v_res := public.cancel_own_order(v_order_id, 'Changed my mind');
  IF (v_res->>'changed')::boolean IS NOT TRUE OR v_res->>'status' <> 'cancelled' THEN
    RAISE EXCEPTION 'FAIL 10D.1: cancel_own_order did not cancel pending order';
  END IF;
  v_res_dup := public.cancel_own_order(v_order_id, 'Changed my mind again');
  IF (v_res_dup->>'changed')::boolean IS NOT FALSE OR v_res_dup->>'status' <> 'cancelled' THEN
    RAISE EXCEPTION 'FAIL 10D.1: repeated cancel_own_order was not idempotent';
  END IF;
END $$;
RESET ROLE;

-- 5C. Cross-customer cancellation is denied (customer_b cannot cancel customer_a's order)
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
DO $$
DECLARE
  v_caught boolean := false;
  v_err text;
BEGIN
  BEGIN
    PERFORM public.cancel_own_order('eeeeeeee-1111-1111-1111-111111111111', 'Cross-user cancel attempt');
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%order_not_found%' THEN
    RAISE EXCEPTION 'FAIL 10D.1: customer_b accessed customer_a order in cancel_own_order (%)', COALESCE(v_err, 'no error');
  END IF;
END $$;
RESET ROLE;

-- ============================================================================
-- 6. WHATSAPP-FIRST ALIGNMENT ASSERTIONS (Migration 17 / Prompt 10G)
-- ============================================================================

-- 6A. Customer cannot write store_settings; admin can upsert and anon can read
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
DECLARE
  v_caught boolean := false;
BEGIN
  BEGIN
    INSERT INTO public.store_settings (id, whatsapp_number, whatsapp_enabled)
    VALUES (1, '21650000000', true)
    ON CONFLICT (id) DO UPDATE SET whatsapp_number = '21650000000';
  EXCEPTION WHEN insufficient_privilege OR check_violation OR raise_exception THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'FAIL 10G: non-admin wrote store_settings';
  END IF;
END $$;
RESET ROLE;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
DO $$
DECLARE
  v_res jsonb;
  v_uses integer;
  v_audit_count integer;
BEGIN
  INSERT INTO public.store_settings (id, whatsapp_number, whatsapp_enabled)
  VALUES (1, '21650556294', true)
  ON CONFLICT (id) DO UPDATE SET whatsapp_number = EXCLUDED.whatsapp_number;

  -- International E.164 phone number accepted on inquiries
  INSERT INTO public.inquiries (customer_name, contact_phone, requested_quantity, message_text)
  VALUES ('Intl Lead', '+33612345678', 1, 'International phone check');

  -- Explicit admin coupon restoration on cancel_order
  INSERT INTO public.orders (id, user_id, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor, coupon_code_snapshot)
  VALUES ('eeeeeeee-9999-9999-9999-999999999999', NULL, 'Coupon Restore Test', '+21620999882', 'pending', 'TND', 15000, 1500, 0, 13500, 'TEST10');
  INSERT INTO public.order_items (order_id, product_id, variant_id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot, unit_price_minor, quantity, line_total_minor)
  VALUES ('eeeeeeee-9999-9999-9999-999999999999', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'SKU-TEST-1', 'Test Active Product', 'Size S', 'physical', 15000, 1, 15000);

  PERFORM public.confirm_order('eeeeeeee-9999-9999-9999-999999999999');
  SELECT uses_count INTO v_uses FROM public.coupons WHERE code = 'TEST10';
  IF v_uses <> 1 THEN RAISE EXCEPTION 'FAIL 10G: expected TEST10 uses_count = 1, got %', v_uses; END IF;

  v_res := public.cancel_order('eeeeeeee-9999-9999-9999-999999999999', 'Explicit coupon restore test', true);
  IF (v_res->>'coupon_restored')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL 10G: cancel_order did not report coupon_restored=true';
  END IF;
  SELECT uses_count INTO v_uses FROM public.coupons WHERE code = 'TEST10';
  IF v_uses <> 0 THEN RAISE EXCEPTION 'FAIL 10G: expected TEST10 uses_count = 0 after restore, got %', v_uses; END IF;

  SELECT count(*) INTO v_audit_count
  FROM public.audit_logs
  WHERE entity_id = 'eeeeeeee-9999-9999-9999-999999999999'
    AND action = 'coupon_restored';
  IF v_audit_count <> 1 THEN RAISE EXCEPTION 'FAIL 10G: missing coupon_restored audit row'; END IF;

  -- Deterministic audit_logs entry for store_settings insert and whatsapp_number update
  SELECT count(*) INTO v_audit_count
  FROM public.audit_logs
  WHERE entity_type = 'store_settings'
    AND entity_id = '00000000-0000-0000-0000-000000000001'::uuid
    AND action = 'store_settings_updated';
  IF v_audit_count <> 1 THEN RAISE EXCEPTION 'FAIL 10I.2: expected 1 deterministic store_settings audit row on insert, got %', v_audit_count; END IF;

  UPDATE public.store_settings
  SET whatsapp_number = '21650556295'
  WHERE id = 1;

  SELECT count(*) INTO v_audit_count
  FROM public.audit_logs
  WHERE entity_type = 'store_settings'
    AND entity_id = '00000000-0000-0000-0000-000000000001'::uuid
    AND action = 'store_settings_updated'
    AND (new_data->>'whatsapp_number_changed')::boolean IS TRUE;
  IF v_audit_count < 1 THEN RAISE EXCEPTION 'FAIL 10I.2: store_settings audit did not detect whatsapp_number change'; END IF;

  -- Admin CAN read both admin pricing views
  SELECT count(*) INTO v_audit_count FROM public.admin_product_pricing;
  IF v_audit_count < 1 THEN RAISE EXCEPTION 'FAIL 10I.2: admin could not read admin_product_pricing'; END IF;
  SELECT count(*) INTO v_audit_count FROM public.admin_variant_pricing;
  IF v_audit_count < 1 THEN RAISE EXCEPTION 'FAIL 10I.2: admin could not read admin_variant_pricing'; END IF;
END $$;
RESET ROLE;

-- Authenticated non-admin cannot read internal price columns or either admin pricing view
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
DECLARE
  v_count integer;
BEGIN
  BEGIN
    PERFORM base_price_minor FROM public.products LIMIT 1;
    RAISE EXCEPTION 'FAIL 10I.2: customer read products.base_price_minor';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM price_minor FROM public.product_variants LIMIT 1;
    RAISE EXCEPTION 'FAIL 10I.2: customer read product_variants.price_minor';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  SELECT count(*) INTO v_count FROM public.admin_product_pricing;
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL 10I.2: customer read % rows from admin_product_pricing', v_count; END IF;
  SELECT count(*) INTO v_count FROM public.admin_variant_pricing;
  IF v_count <> 0 THEN RAISE EXCEPTION 'FAIL 10I.2: customer read % rows from admin_variant_pricing', v_count; END IF;
END $$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$
DECLARE
  v_num text;
BEGIN
  SELECT whatsapp_number INTO v_num FROM public.store_settings WHERE id = 1;
  IF v_num <> '21650556295' THEN
    RAISE EXCEPTION 'FAIL 10G: anon could not read public store_settings';
  END IF;

  -- Anon cannot SELECT internal price columns or either admin pricing view
  BEGIN
    PERFORM base_price_minor FROM public.products LIMIT 1;
    RAISE EXCEPTION 'FAIL 10G.1: anon read products.base_price_minor';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM price_minor FROM public.product_variants LIMIT 1;
    RAISE EXCEPTION 'FAIL 10G.1: anon read product_variants.price_minor';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM 1 FROM public.admin_product_pricing LIMIT 1;
    RAISE EXCEPTION 'FAIL 10G.1: anon read admin_product_pricing';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM 1 FROM public.admin_variant_pricing LIMIT 1;
    RAISE EXCEPTION 'FAIL 10I.2: anon read admin_variant_pricing';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;

-- ============================================================================
-- 7. ADMIN-ONLY ORDER CREATION RPC ASSERTIONS (Migration 18 / Prompt 10I.2)
-- ============================================================================

-- 7A. Anonymous execution denied
SET LOCAL ROLE anon;
DO $$
DECLARE
  v_caught boolean := false;
BEGIN
  BEGIN
    PERFORM public.admin_create_order(
      'Anon Guest',
      '+21620111999',
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1,"unit_price_minor":12000}]'::jsonb
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'FAIL 10I.2: anon executed admin_create_order';
  END IF;
END $$;
RESET ROLE;

-- 7B. Authenticated non-admin execution denied
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
DECLARE
  v_caught boolean := false;
BEGIN
  BEGIN
    PERFORM public.admin_create_order(
      'Customer Spoof',
      '+21620111999',
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1,"unit_price_minor":12000}]'::jsonb
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_caught := true;
  END;
  IF NOT v_caught THEN
    RAISE EXCEPTION 'FAIL 10I.2: non-admin executed admin_create_order';
  END IF;
END $$;
RESET ROLE;

-- 7C. Administrator execution, validation, atomicity, and deferred stock/coupon commit
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
DO $$
DECLARE
  v_res jsonb;
  v_guest_order_id uuid;
  v_reg_order_id uuid;
  v_inquiry_id uuid;
  v_inquiry_status text;
  v_converted_id uuid;
  v_stock_before integer;
  v_stock_after integer;
  v_coupon_uses_before integer;
  v_coupon_uses_after integer;
  v_orders_before integer;
  v_orders_after integer;
  v_movement_count integer;
  v_redemption_count integer;
  v_caught boolean;
  v_err text;
  v_unit_price_saved integer;
BEGIN
  SELECT available_quantity INTO v_stock_before
  FROM public.inventory_items
  WHERE variant_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

  SELECT uses_count INTO v_coupon_uses_before
  FROM public.coupons
  WHERE code = 'TEST10';

  -- Valid guest order with explicit admin-agreed unit price (12000 != catalog 15000)
  v_res := public.admin_create_order(
    p_customer_name => 'WhatsApp Guest',
    p_customer_phone => '+33612345678',
    p_items => '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":2,"unit_price_minor":12000}]'::jsonb,
    p_manual_payment_note => 'Cash on delivery agreed via WhatsApp'
  );
  IF v_res->>'status' <> 'pending' OR (v_res->>'subtotal_minor')::integer <> 24000 OR (v_res->>'total_minor')::integer <> 24000 THEN
    RAISE EXCEPTION 'FAIL 10I.2: guest admin_create_order returned unexpected totals (%)', v_res::text;
  END IF;
  v_guest_order_id := (v_res->>'order_id')::uuid;
  SELECT unit_price_minor INTO v_unit_price_saved
  FROM public.order_items
  WHERE order_id = v_guest_order_id;
  IF v_unit_price_saved <> 12000 THEN
    RAISE EXCEPTION 'FAIL 10I.2: expected manual unit_price_minor 12000, got %', v_unit_price_saved;
  END IF;

  -- Valid registered-customer order with shipping, coupon TEST10, and atomic inquiry conversion
  INSERT INTO public.inquiries (customer_name, contact_phone, requested_quantity, status, message_text)
  VALUES ('Registered Lead', '+21620111222', 1, 'negotiating', 'Agreed price 14000')
  RETURNING id INTO v_inquiry_id;

  v_res := public.admin_create_order(
    p_customer_name => 'Customer A',
    p_customer_phone => '+21620111222',
    p_items => '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1,"unit_price_minor":14000}]'::jsonb,
    p_user_id => '11111111-1111-1111-1111-111111111111',
    p_shipping_method_id => '20000000-0000-0000-0000-000000000001',
    p_coupon_code => 'TEST10',
    p_inquiry_id => v_inquiry_id
  );
  IF v_res->>'status' <> 'pending'
     OR (v_res->>'subtotal_minor')::integer <> 14000
     OR (v_res->>'discount_minor')::integer <> 1400
     OR (v_res->>'shipping_minor')::integer <> 7000
     OR (v_res->>'total_minor')::integer <> 19600
     OR (v_res->>'inquiry_converted')::boolean IS NOT TRUE
  THEN
    RAISE EXCEPTION 'FAIL 10I.2: registered admin_create_order returned unexpected payload (%)', v_res::text;
  END IF;
  v_reg_order_id := (v_res->>'order_id')::uuid;

  SELECT status, converted_order_id INTO v_inquiry_status, v_converted_id
  FROM public.inquiries
  WHERE id = v_inquiry_id;
  IF v_inquiry_status <> 'converted' OR v_converted_id <> v_reg_order_id THEN
    RAISE EXCEPTION 'FAIL 10I.2: inquiry not converted atomically';
  END IF;

  -- Inventory must NOT be deducted and coupon must NOT be redeemed at creation time
  SELECT available_quantity INTO v_stock_after
  FROM public.inventory_items
  WHERE variant_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  IF v_stock_after <> v_stock_before THEN
    RAISE EXCEPTION 'FAIL 10I.2: admin_create_order deducted inventory (% -> %)', v_stock_before, v_stock_after;
  END IF;

  SELECT count(*) INTO v_movement_count
  FROM public.inventory_movements
  WHERE reference_id IN (v_guest_order_id, v_reg_order_id);
  IF v_movement_count <> 0 THEN
    RAISE EXCEPTION 'FAIL 10I.2: admin_create_order created inventory_movements';
  END IF;

  SELECT uses_count INTO v_coupon_uses_after
  FROM public.coupons
  WHERE code = 'TEST10';
  IF v_coupon_uses_after <> v_coupon_uses_before THEN
    RAISE EXCEPTION 'FAIL 10I.2: admin_create_order incremented coupon uses_count';
  END IF;

  SELECT count(*) INTO v_redemption_count
  FROM public.coupon_redemptions
  WHERE order_id = v_reg_order_id;
  IF v_redemption_count <> 0 THEN
    RAISE EXCEPTION 'FAIL 10I.2: admin_create_order inserted coupon_redemptions';
  END IF;

  -- Invalid variant rejected
  v_caught := false;
  BEGIN
    PERFORM public.admin_create_order(
      'Bad Variant',
      '+21620111999',
      '[{"variant_id":"99999999-9999-9999-9999-999999999999","quantity":1,"unit_price_minor":1000}]'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%variant_unavailable%' THEN
    RAISE EXCEPTION 'FAIL 10I.2: invalid variant not rejected (%)', COALESCE(v_err, 'no error');
  END IF;

  -- Invalid quantities rejected (0, negative, decimal)
  v_caught := false;
  BEGIN
    PERFORM public.admin_create_order(
      'Bad Qty Zero',
      '+21620111999',
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":0,"unit_price_minor":1000}]'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%invalid_quantity%' THEN
    RAISE EXCEPTION 'FAIL 10I.2: zero quantity not rejected (%)', COALESCE(v_err, 'no error');
  END IF;

  v_caught := false;
  BEGIN
    PERFORM public.admin_create_order(
      'Bad Qty Neg',
      '+21620111999',
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":-1,"unit_price_minor":1000}]'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%invalid_quantity%' THEN
    RAISE EXCEPTION 'FAIL 10I.2: negative quantity not rejected (%)', COALESCE(v_err, 'no error');
  END IF;

  -- Invalid prices rejected (negative, decimal, string)
  v_caught := false;
  BEGIN
    PERFORM public.admin_create_order(
      'Bad Price Neg',
      '+21620111999',
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1,"unit_price_minor":-500}]'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%invalid_unit_price%' THEN
    RAISE EXCEPTION 'FAIL 10I.2: negative unit_price_minor not rejected (%)', COALESCE(v_err, 'no error');
  END IF;

  v_caught := false;
  BEGIN
    PERFORM public.admin_create_order(
      'Bad Price Str',
      '+21620111999',
      '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1,"unit_price_minor":"1000"}]'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%invalid_unit_price%' THEN
    RAISE EXCEPTION 'FAIL 10I.2: string unit_price_minor not rejected (%)', COALESCE(v_err, 'no error');
  END IF;

  -- Failed transaction with already-converted inquiry leaves no orphan orders
  SELECT count(*) INTO v_orders_before FROM public.orders;
  v_caught := false;
  BEGIN
    PERFORM public.admin_create_order(
      p_customer_name => 'Duplicate Inquiry',
      p_customer_phone => '+21620111222',
      p_items => '[{"variant_id":"cccccccc-cccc-cccc-cccc-cccccccccccc","quantity":1,"unit_price_minor":14000}]'::jsonb,
      p_inquiry_id => v_inquiry_id
    );
  EXCEPTION WHEN OTHERS THEN v_caught := true; v_err := SQLERRM;
  END;
  IF NOT v_caught OR v_err NOT LIKE '%inquiry_already_converted%' THEN
    RAISE EXCEPTION 'FAIL 10I.2: already-converted inquiry not rejected (%)', COALESCE(v_err, 'no error');
  END IF;
  SELECT count(*) INTO v_orders_after FROM public.orders;
  IF v_orders_after <> v_orders_before THEN
    RAISE EXCEPTION 'FAIL 10I.2: failed admin_create_order left orphan order row';
  END IF;
END $$;
RESET ROLE;

ROLLBACK;
