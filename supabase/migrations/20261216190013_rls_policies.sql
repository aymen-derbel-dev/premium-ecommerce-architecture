-- Migration 13: Default-Deny RLS Enable & Explicit Policies on All 16 Tables

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

-- 1. profiles
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY "profiles_select_admin"
  ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY "profiles_update_admin"
  ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 2. user_roles (read-only for own user or admin; zero client writes)
CREATE POLICY "user_roles_select_own"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "user_roles_select_admin"
  ON public.user_roles FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

-- 3. addresses
CREATE POLICY "addresses_select_own"
  ON public.addresses FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "addresses_insert_own"
  ON public.addresses FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "addresses_update_own"
  ON public.addresses FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "addresses_delete_own"
  ON public.addresses FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "addresses_select_admin"
  ON public.addresses FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

-- 4. categories
CREATE POLICY "categories_select_public"
  ON public.categories FOR SELECT TO anon, authenticated
  USING (is_active = true);

CREATE POLICY "categories_admin_all"
  ON public.categories FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 5. products
CREATE POLICY "products_select_public"
  ON public.products FOR SELECT TO anon, authenticated
  USING (status = 'active' AND deleted_at IS NULL);

CREATE POLICY "products_admin_all"
  ON public.products FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 6. product_categories
CREATE POLICY "product_categories_select_public"
  ON public.product_categories FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_categories.product_id
        AND p.status = 'active'
        AND p.deleted_at IS NULL
    )
  );

CREATE POLICY "product_categories_admin_all"
  ON public.product_categories FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 7. product_variants
CREATE POLICY "product_variants_select_public"
  ON public.product_variants FOR SELECT TO anon, authenticated
  USING (
    is_active = true
    AND deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_variants.product_id
        AND p.status = 'active'
        AND p.deleted_at IS NULL
    )
  );

CREATE POLICY "product_variants_admin_all"
  ON public.product_variants FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 8. inventory_items (no anon/customer access; admin read-only, mutations via movements)
CREATE POLICY "inventory_items_select_admin"
  ON public.inventory_items FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

-- 9. inventory_movements (admin read & append-only insert)
CREATE POLICY "inventory_movements_select_admin"
  ON public.inventory_movements FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY "inventory_movements_insert_admin"
  ON public.inventory_movements FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

-- 10. coupons (admin SELECT/INSERT/UPDATE; soft-deactivate via is_active = false, no DELETE)
CREATE POLICY "coupons_select_admin"
  ON public.coupons FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY "coupons_insert_admin"
  ON public.coupons FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "coupons_update_admin"
  ON public.coupons FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 11. shipping_methods
CREATE POLICY "shipping_methods_select_public"
  ON public.shipping_methods FOR SELECT TO anon, authenticated
  USING (is_active = true);

CREATE POLICY "shipping_methods_admin_all"
  ON public.shipping_methods FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 12. orders (customer read-only own; admin SELECT/INSERT/UPDATE, no DELETE)
CREATE POLICY "orders_select_own"
  ON public.orders FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "orders_select_admin"
  ON public.orders FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY "orders_insert_admin"
  ON public.orders FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "orders_update_admin"
  ON public.orders FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 13. order_items (customer read-only via own orders; admin SELECT/INSERT, immutable snapshots)
CREATE POLICY "order_items_select_own"
  ON public.order_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "order_items_select_admin"
  ON public.order_items FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY "order_items_insert_admin"
  ON public.order_items FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.is_admin())
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.status = 'pending'
    )
  );

-- 14. coupon_redemptions (customer read-only own; admin SELECT; inserts strictly via confirm_order RPC)
CREATE POLICY "coupon_redemptions_select_own"
  ON public.coupon_redemptions FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "coupon_redemptions_select_admin"
  ON public.coupon_redemptions FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

-- 15. shipments (customer read-only via own orders; admin SELECT/INSERT/UPDATE, no DELETE)
CREATE POLICY "shipments_select_own"
  ON public.shipments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = shipments.order_id
        AND o.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "shipments_select_admin"
  ON public.shipments FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

CREATE POLICY "shipments_insert_admin"
  ON public.shipments FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "shipments_update_admin"
  ON public.shipments FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 16. inquiries (admin-only manual log)
CREATE POLICY "inquiries_admin_all"
  ON public.inquiries FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));
