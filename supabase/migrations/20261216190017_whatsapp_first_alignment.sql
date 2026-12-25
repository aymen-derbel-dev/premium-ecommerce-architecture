-- Migration 17: WhatsApp-First Business Alignment (Unapplied)
-- 1. Relax +216-only phone checks to accept Tunisian and international E.164 numbers.
-- 2. Add public.store_settings for admin-configurable WhatsApp business number.
-- 3. Extend audit_logs actions and add explicit p_restore_coupon flag to cancel_order().

-- 1. International + Tunisian E.164 phone validation
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_phone_tn_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_phone_intl_check
  CHECK (phone IS NULL OR phone ~ '^\+[1-9][0-9]{6,14}$');

ALTER TABLE public.addresses DROP CONSTRAINT IF EXISTS addresses_phone_tn_check;
ALTER TABLE public.addresses
  ADD CONSTRAINT addresses_phone_intl_check
  CHECK (phone ~ '^\+[1-9][0-9]{6,14}$');

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_phone_tn_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_phone_intl_check
  CHECK (customer_phone ~ '^\+[1-9][0-9]{6,14}$');

ALTER TABLE public.inquiries DROP CONSTRAINT IF EXISTS inquiries_phone_tn_check;
ALTER TABLE public.inquiries
  ADD CONSTRAINT inquiries_phone_intl_check
  CHECK (contact_phone IS NULL OR contact_phone ~ '^\+[1-9][0-9]{6,14}$');

-- 2. Single-row store_settings table (publicly readable contact config, admin-only writes)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  whatsapp_number text CHECK (whatsapp_number IS NULL OR whatsapp_number ~ '^[1-9][0-9]{6,14}$'),
  whatsapp_enabled boolean NOT NULL DEFAULT true,
  default_currency char(3) NOT NULL DEFAULT 'TND' CHECK (default_currency = 'TND'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_store_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

REVOKE ALL ON TABLE public.store_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.store_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.store_settings TO authenticated;

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "store_settings_select_public"
  ON public.store_settings FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "store_settings_insert_admin"
  ON public.store_settings FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

CREATE POLICY "store_settings_update_admin"
  ON public.store_settings FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

-- 3. Extend audit_logs allowed actions for explicit coupon restoration & settings changes
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_action_check;
ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_action_check
  CHECK (action IN (
    'order_status_changed',
    'inventory_manual_movement',
    'coupon_restored',
    'store_settings_updated'
  ));

-- 4. Update cancel_order() to support explicit administrative coupon restoration
DROP FUNCTION IF EXISTS public.cancel_order(uuid, text);

CREATE OR REPLACE FUNCTION public.cancel_order(
  p_order_id uuid,
  p_reason text,
  p_restore_coupon boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_reason text;
  v_item record;
  v_deleted_coupon_id uuid;
  v_coupon_restored boolean := false;
BEGIN
  IF NOT (SELECT public.is_admin()) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  v_reason := trim(COALESCE(p_reason, ''));
  IF char_length(v_reason) < 3 OR char_length(v_reason) > 500 THEN
    RAISE EXCEPTION 'invalid_reason';
  END IF;

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  IF v_order.status = 'cancelled' THEN
    RETURN jsonb_build_object(
      'order_id', p_order_id,
      'status', 'cancelled',
      'changed', false,
      'coupon_restored', false
    );
  END IF;

  IF v_order.status IN ('shipped', 'delivered') THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;

  IF v_order.status = 'confirmed' THEN
    FOR v_item IN
      SELECT im.variant_id, oi.id AS order_item_id, oi.quantity
      FROM public.order_items oi
      JOIN public.inventory_movements im
        ON im.order_item_id = oi.id
       AND im.movement_type = 'order_deduction'
      WHERE oi.order_id = p_order_id
      ORDER BY im.variant_id ASC, oi.id ASC
    LOOP
      INSERT INTO public.inventory_movements (
        variant_id,
        movement_type,
        quantity_delta,
        reference_type,
        reference_id,
        order_item_id,
        actor_user_id,
        note
      )
      VALUES (
        v_item.variant_id,
        'order_restock',
        v_item.quantity,
        'order',
        p_order_id,
        v_item.order_item_id,
        (SELECT auth.uid()),
        'Order cancelled: ' || v_reason
      );
    END LOOP;
  END IF;

  IF p_restore_coupon THEN
    DELETE FROM public.coupon_redemptions
    WHERE order_id = p_order_id
    RETURNING coupon_id INTO v_deleted_coupon_id;

    IF v_deleted_coupon_id IS NOT NULL THEN
      UPDATE public.coupons
      SET uses_count = GREATEST(0, uses_count - 1)
      WHERE id = v_deleted_coupon_id;

      v_coupon_restored := true;

      INSERT INTO public.audit_logs (
        actor_id,
        action,
        entity_type,
        entity_id,
        old_data,
        new_data,
        reason
      )
      VALUES (
        (SELECT auth.uid()),
        'coupon_restored',
        'order',
        p_order_id,
        jsonb_build_object('coupon_id', v_deleted_coupon_id),
        jsonb_build_object('restored', true),
        v_reason
      );
    END IF;
  END IF;

  UPDATE public.orders
  SET status = 'cancelled',
      cancelled_at = now(),
      cancel_reason = v_reason
  WHERE id = p_order_id;

  RETURN jsonb_build_object(
    'order_id', p_order_id,
    'status', 'cancelled',
    'changed', true,
    'coupon_restored', v_coupon_restored
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_order(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order(uuid, text, boolean) TO authenticated;

-- 5. Restrict public SELECT on products & product_variants to exclude internal price columns
REVOKE SELECT ON public.products FROM anon, authenticated;
GRANT SELECT (
  id,
  name,
  slug,
  description,
  product_type,
  status,
  deleted_at,
  created_at,
  updated_at
) ON public.products TO anon, authenticated;

REVOKE SELECT ON public.product_variants FROM anon, authenticated;
GRANT SELECT (
  id,
  product_id,
  sku,
  title,
  options,
  is_active,
  requires_shipping,
  weight_grams,
  deleted_at,
  created_at,
  updated_at
) ON public.product_variants TO anon, authenticated;

-- Admin-only pricing views (run as view owner, gated by is_admin() predicate)
CREATE OR REPLACE VIEW public.admin_product_pricing AS
SELECT id AS product_id, base_price_minor, currency_code
FROM public.products
WHERE (SELECT public.is_admin());

REVOKE ALL ON public.admin_product_pricing FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_product_pricing TO authenticated;

CREATE OR REPLACE VIEW public.admin_variant_pricing AS
SELECT id AS variant_id, product_id, price_minor, currency_code
FROM public.product_variants
WHERE (SELECT public.is_admin());

REVOKE ALL ON public.admin_variant_pricing FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_variant_pricing TO authenticated;

-- 6. Audit trigger for store_settings inserts and updates
-- Uses a deterministic singleton UUID for store_settings.id = 1 (audit_logs.entity_id is uuid).
CREATE OR REPLACE FUNCTION public.audit_store_settings_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_singleton_entity_id constant uuid := '00000000-0000-0000-0000-000000000001'::uuid;
  v_whatsapp_number_changed boolean;
  v_whatsapp_enabled_changed boolean;
  v_currency_changed boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    v_whatsapp_number_changed := NEW.whatsapp_number IS DISTINCT FROM OLD.whatsapp_number;
    v_whatsapp_enabled_changed := NEW.whatsapp_enabled IS DISTINCT FROM OLD.whatsapp_enabled;
    v_currency_changed := NEW.default_currency IS DISTINCT FROM OLD.default_currency;

    IF NOT (v_whatsapp_number_changed OR v_whatsapp_enabled_changed OR v_currency_changed) THEN
      RETURN NEW;
    END IF;
  ELSE
    v_whatsapp_number_changed := NEW.whatsapp_number IS NOT NULL;
    v_whatsapp_enabled_changed := true;
    v_currency_changed := true;
  END IF;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    old_data,
    new_data,
    reason
  )
  VALUES (
    (SELECT auth.uid()),
    'store_settings_updated',
    'store_settings',
    v_singleton_entity_id,
    CASE WHEN TG_OP = 'UPDATE'
      THEN jsonb_build_object(
        'whatsapp_enabled', OLD.whatsapp_enabled,
        'whatsapp_number_configured', OLD.whatsapp_number IS NOT NULL,
        'whatsapp_number', OLD.whatsapp_number,
        'default_currency', OLD.default_currency
      )
      ELSE NULL
    END,
    jsonb_build_object(
      'whatsapp_enabled', NEW.whatsapp_enabled,
      'whatsapp_number_configured', NEW.whatsapp_number IS NOT NULL,
      'whatsapp_number', NEW.whatsapp_number,
      'default_currency', NEW.default_currency,
      'whatsapp_number_changed', v_whatsapp_number_changed,
      'whatsapp_enabled_changed', v_whatsapp_enabled_changed,
      'default_currency_changed', v_currency_changed
    ),
    CASE WHEN TG_OP = 'INSERT'
      THEN 'Admin initialized store_settings'
      ELSE 'Admin updated store_settings'
    END
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_store_settings_change() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_store_settings_audit ON public.store_settings;
CREATE TRIGGER trg_store_settings_audit
  AFTER INSERT OR UPDATE ON public.store_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_store_settings_change();
