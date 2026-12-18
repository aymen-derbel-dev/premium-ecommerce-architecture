-- ============================================================================
-- DEVELOPMENT-ONLY SEED DATA (Never run in production)
-- ============================================================================
-- Safe to re-run (uses ON CONFLICT DO NOTHING / idempotent movement guard).
-- Contains catalog, shipping methods, and coupons only (TND millimes: 1 TND = 1000).
-- Customers and orders depend on auth.users and are tested inside supabase/tests/rls.test.sql.

BEGIN;

-- 1. Categories (2)
INSERT INTO public.categories (name, slug, description, is_active, sort_order)
VALUES
  ('Category A', 'category-a', 'Prototype Category A', true, 1),
  ('Category B', 'category-b', 'Prototype Category B', true, 2)
ON CONFLICT (slug) DO NOTHING;

-- 2. Products (5, text-only, TND millimes)
INSERT INTO public.products (name, slug, description, product_type, status, currency_code, base_price_minor)
VALUES
  ('Product 01', 'product-01', 'Prototype Product 01', 'physical', 'active', 'TND', 20000),
  ('Product 02', 'product-02', 'Prototype Product 02', 'physical', 'active', 'TND', 35000),
  ('Product 03', 'product-03', 'Prototype Product 03', 'physical', 'active', 'TND', 15000),
  ('Product 04', 'product-04', 'Prototype Product 04', 'physical', 'active', 'TND', 50000),
  ('Product 05', 'product-05', 'Prototype Product 05 (Draft)', 'physical', 'draft', 'TND', 42000)
ON CONFLICT (slug) DO NOTHING;

-- 3. Product-Category Links
INSERT INTO public.product_categories (product_id, category_id)
SELECT p.id, c.id
FROM public.products p
JOIN public.categories c ON (
  (p.slug IN ('product-01', 'product-02', 'product-05') AND c.slug = 'category-a')
  OR (p.slug IN ('product-03', 'product-04', 'product-05') AND c.slug = 'category-b')
)
ON CONFLICT (product_id, category_id) DO NOTHING;

-- 4. Product Variants (SKUs + canonical JSONB options)
INSERT INTO public.product_variants (product_id, sku, title, options, price_minor, currency_code, is_active, requires_shipping)
SELECT p.id, v.sku, v.title, v.options::jsonb, v.price_minor, 'TND', true, true
FROM (
  VALUES
    ('product-01', 'SKU-0001', 'Size S / Color 1', '{"color":"Color 1","size":"Size S"}', 20000),
    ('product-01', 'SKU-0002', 'Size M / Color 1', '{"color":"Color 1","size":"Size M"}', 20000),
    ('product-02', 'SKU-0003', 'Size M / Color 2', '{"color":"Color 2","size":"Size M"}', 35000),
    ('product-02', 'SKU-0004', 'Size L / Color 2', '{"color":"Color 2","size":"Size L"}', 35000),
    ('product-03', 'SKU-0005', 'Size S / Color 1', '{"color":"Color 1","size":"Size S"}', 15000),
    ('product-04', 'SKU-0006', 'Size L / Color 1', '{"color":"Color 1","size":"Size L"}', 50000),
    ('product-05', 'SKU-0007', 'Size M / Color 2', '{"color":"Color 2","size":"Size M"}', 42000)
) AS v(product_slug, sku, title, options, price_minor)
JOIN public.products p ON p.slug = v.product_slug
ON CONFLICT DO NOTHING;

-- 5. Initial Inventory Movements (only if variant has no prior movements)
-- Active variants demonstrate all 3 stock states (threshold = 5):
--   in_stock: SKU-0001 (15), SKU-0002 (10), SKU-0003 (8), SKU-0005 (25)
--   low_stock: SKU-0006 (5 — exact low_stock boundary)
--   out_of_stock: SKU-0004 (active Product 02, 0 movement) & SKU-0007 (draft Product 05, 0 movement)
INSERT INTO public.inventory_movements (variant_id, movement_type, quantity_delta, note)
SELECT pv.id, 'restock', s.qty, 'Initial dev seed restock'
FROM (
  VALUES
    ('SKU-0001', 15),
    ('SKU-0002', 10),
    ('SKU-0003', 8),
    ('SKU-0005', 25),
    ('SKU-0006', 5)
) AS s(sku, qty)
JOIN public.product_variants pv ON pv.sku = s.sku AND pv.deleted_at IS NULL
WHERE NOT EXISTS (
  SELECT 1 FROM public.inventory_movements im WHERE im.variant_id = pv.id
);

-- 6. Shipping Methods (TND millimes)
INSERT INTO public.shipping_methods (code, name, description, price_minor, currency_code, is_active)
VALUES
  ('STANDARD', 'Standard Delivery', 'Manual delivery arranged via WhatsApp', 7000, 'TND', true)
ON CONFLICT (code) DO NOTHING;

-- 7. Sample Coupon
INSERT INTO public.coupons (code, discount_type, discount_value, currency_code, min_order_minor, max_uses, is_active)
VALUES
  ('PROTO10', 'percentage', 10, 'TND', 10000, 100, true)
ON CONFLICT (code) DO NOTHING;

COMMIT;
