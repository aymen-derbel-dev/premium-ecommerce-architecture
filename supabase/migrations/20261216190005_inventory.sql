-- Migration 05: Inventory Items & Immutable Inventory Movements
-- Stock changes ONLY via inventory_movements inserts, synchronized atomically to inventory_items.

CREATE TABLE public.inventory_items (
  variant_id uuid PRIMARY KEY REFERENCES public.product_variants(id) ON DELETE CASCADE,
  available_quantity integer NOT NULL DEFAULT 0 CHECK (available_quantity >= 0),
  low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  track_inventory boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_inventory_items_updated_at
  BEFORE UPDATE ON public.inventory_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  movement_type text NOT NULL
    CHECK (movement_type IN ('restock', 'order_deduction', 'order_restock', 'adjustment')),
  quantity_delta integer NOT NULL CHECK (quantity_delta <> 0),
  reference_type text,
  reference_id uuid,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_inventory_movements_variant_created
  ON public.inventory_movements (variant_id, created_at DESC);
CREATE INDEX idx_inventory_movements_actor_user_id
  ON public.inventory_movements (actor_user_id);

-- Auto-initialize inventory row when a product variant is created
CREATE OR REPLACE FUNCTION public.init_inventory_for_variant()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.inventory_items (variant_id, available_quantity, track_inventory)
  VALUES (NEW.id, 0, NEW.requires_shipping)
  ON CONFLICT (variant_id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.init_inventory_for_variant() FROM PUBLIC;

CREATE TRIGGER trg_product_variant_init_inventory
  AFTER INSERT ON public.product_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.init_inventory_for_variant();

-- Synchronize inventory_items.available_quantity atomically on inventory_movements insert.
-- Prevents negative stock via row lock (FOR UPDATE) + CHECK (available_quantity >= 0).
CREATE OR REPLACE FUNCTION public.apply_inventory_movement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_track boolean;
BEGIN
  SELECT track_inventory
  INTO v_track
  FROM public.inventory_items
  WHERE variant_id = NEW.variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory record not found for variant %', NEW.variant_id;
  END IF;

  IF v_track THEN
    UPDATE public.inventory_items
    SET available_quantity = available_quantity + NEW.quantity_delta
    WHERE variant_id = NEW.variant_id;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_inventory_movement() FROM PUBLIC;

CREATE TRIGGER trg_inventory_movement_apply
  AFTER INSERT ON public.inventory_movements
  FOR EACH ROW
  EXECUTE FUNCTION public.apply_inventory_movement();
