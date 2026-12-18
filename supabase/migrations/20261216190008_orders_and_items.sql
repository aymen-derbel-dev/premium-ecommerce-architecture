-- Migration 08: Admin-Created Orders, Order Item Snapshots, Coupon Redemptions & State Guard

CREATE SEQUENCE public.order_number_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_email text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  manual_payment_note text,
  currency_code char(3) NOT NULL DEFAULT 'TND' CHECK (currency_code = 'TND'),
  subtotal_minor integer NOT NULL CHECK (subtotal_minor >= 0),
  discount_minor integer NOT NULL DEFAULT 0 CHECK (discount_minor >= 0 AND discount_minor <= subtotal_minor),
  shipping_minor integer NOT NULL DEFAULT 0 CHECK (shipping_minor >= 0),
  total_minor integer NOT NULL CHECK (total_minor >= 0),
  shipping_method_name_snapshot text,
  shipping_address_snapshot jsonb,
  coupon_code_snapshot text,
  admin_notes text,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  placed_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_phone_tn_check CHECK (customer_phone ~ '^\+216[0-9]{8}$'),
  CONSTRAINT orders_total_math_check CHECK (total_minor = subtotal_minor - discount_minor + shipping_minor)
);

CREATE INDEX idx_orders_user_placed ON public.orders (user_id, placed_at DESC);
CREATE INDEX idx_orders_status ON public.orders (status);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Assign human-readable order_number via SECURITY DEFINER trigger (always overwrites caller input)
CREATE OR REPLACE FUNCTION public.assign_order_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.order_number := public.format_prefixed_number('ORD', nextval('public.order_number_seq'));
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_order_number() FROM PUBLIC;

CREATE TRIGGER trg_orders_assign_number
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_order_number();

-- Enforce order immutability, allowed state transitions, and RPC-only confirm/cancel guard
CREATE OR REPLACE FUNCTION public.enforce_order_state_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.order_number IS DISTINCT FROM OLD.order_number THEN
    RAISE EXCEPTION 'orders.order_number is immutable';
  END IF;

  IF OLD.status <> 'pending' AND (
    NEW.currency_code IS DISTINCT FROM OLD.currency_code OR
    NEW.subtotal_minor IS DISTINCT FROM OLD.subtotal_minor OR
    NEW.discount_minor IS DISTINCT FROM OLD.discount_minor OR
    NEW.shipping_minor IS DISTINCT FROM OLD.shipping_minor OR
    NEW.total_minor IS DISTINCT FROM OLD.total_minor
  ) THEN
    RAISE EXCEPTION 'Order monetary columns are immutable after leaving pending status';
  END IF;

  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status IN ('confirmed', 'cancelled') AND current_user IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Direct status update to % is forbidden; use confirm_order or cancel_order RPC', NEW.status;
  END IF;

  IF OLD.status = 'pending' AND NEW.status IN ('confirmed', 'cancelled') THEN
    RETURN NEW;
  ELSIF OLD.status = 'confirmed' AND NEW.status IN ('shipped', 'cancelled') THEN
    RETURN NEW;
  ELSIF OLD.status = 'shipped' AND NEW.status = 'delivered' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid order status transition from % to %', OLD.status, NEW.status;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_order_state_transition() FROM PUBLIC;

CREATE TRIGGER trg_orders_state_transition
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_order_state_transition();

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  sku_snapshot text NOT NULL,
  product_name_snapshot text NOT NULL,
  variant_title_snapshot text NOT NULL,
  variant_options_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  product_type_snapshot text NOT NULL CHECK (product_type_snapshot IN ('physical', 'digital')),
  unit_price_minor integer NOT NULL CHECK (unit_price_minor >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  line_total_minor integer NOT NULL CHECK (line_total_minor = unit_price_minor * quantity),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_order_items_order_id ON public.order_items (order_id);
CREATE INDEX idx_order_items_product_id ON public.order_items (product_id);
CREATE INDEX idx_order_items_variant_id ON public.order_items (variant_id);

-- Link inventory_movements to order_items for DB-level confirm/cancel idempotency
ALTER TABLE public.inventory_movements
  ADD COLUMN order_item_id uuid REFERENCES public.order_items(id) ON DELETE SET NULL;

CREATE INDEX idx_inventory_movements_order_item_id
  ON public.inventory_movements (order_item_id);

CREATE UNIQUE INDEX idx_inventory_movements_order_item_type
  ON public.inventory_movements (order_item_id, movement_type)
  WHERE order_item_id IS NOT NULL AND movement_type IN ('order_deduction', 'order_restock');

CREATE TABLE public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  discount_applied_minor integer NOT NULL CHECK (discount_applied_minor >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_coupon_redemptions_coupon_user ON public.coupon_redemptions (coupon_id, user_id);
CREATE INDEX idx_coupon_redemptions_user_id ON public.coupon_redemptions (user_id);
