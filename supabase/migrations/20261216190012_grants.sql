-- Migration 12: Least-Privilege Grants & Default-Privilege Hardening
-- Mitigates Supabase's permissive default privileges in public schema.

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;
-- Global default-privilege revocation required because per-schema ALTER DEFAULT PRIVILEGES
-- cannot revoke global PUBLIC EXECUTE on functions (PostgreSQL docs).
-- Assumes migrations run as the function-owning migration role (e.g., postgres);
-- as defense-in-depth (AGENTS.md), every function also carries REVOKE ALL ... FROM PUBLIC.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

-- Public & authenticated read-only catalog + stock view
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT SELECT ON public.products TO anon, authenticated;
GRANT SELECT ON public.product_categories TO anon, authenticated;
GRANT SELECT ON public.product_variants TO anon, authenticated;
GRANT SELECT ON public.shipping_methods TO anon, authenticated;
GRANT SELECT ON public.product_variant_stock_status TO anon, authenticated;

-- Authenticated user self-service tables (enforced by RLS + column grant on profiles)
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, phone) ON public.profiles TO authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.addresses TO authenticated;
GRANT SELECT ON public.orders, public.order_items, public.coupon_redemptions, public.shipments TO authenticated;

-- Admin-managed tables (still strictly gated by is_admin() RLS policies)
GRANT INSERT, UPDATE, DELETE ON public.categories, public.products, public.product_categories, public.product_variants TO authenticated;
GRANT SELECT ON public.inventory_items TO authenticated;
GRANT SELECT, INSERT ON public.inventory_movements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipping_methods, public.inquiries TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.orders, public.shipments TO authenticated;
GRANT SELECT, INSERT ON public.coupons TO authenticated;
GRANT UPDATE (code, discount_type, discount_value, currency_code, min_order_minor, max_uses, starts_at, ends_at, is_active) ON public.coupons TO authenticated;
GRANT INSERT ON public.order_items TO authenticated;

-- Functions
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
