-- Migration 11: Safe Public Stock-Status View
-- Exposes only a 3-state stock enum for active, non-deleted catalog items.
-- Intentionally omits raw available_quantity and runs with view-owner privileges
-- so anon/authenticated can read stock status without SELECT access to inventory_items.

CREATE OR REPLACE VIEW public.product_variant_stock_status AS
SELECT
  pv.id AS variant_id,
  pv.product_id,
  CASE
    WHEN ii.track_inventory = false THEN 'in_stock'
    WHEN COALESCE(ii.available_quantity, 0) <= 0 THEN 'out_of_stock'
    WHEN ii.available_quantity <= ii.low_stock_threshold THEN 'low_stock'
    ELSE 'in_stock'
  END AS stock_status
FROM public.product_variants pv
JOIN public.products p ON p.id = pv.product_id
LEFT JOIN public.inventory_items ii ON ii.variant_id = pv.id
WHERE pv.is_active = true
  AND pv.deleted_at IS NULL
  AND p.status = 'active'
  AND p.deleted_at IS NULL;
