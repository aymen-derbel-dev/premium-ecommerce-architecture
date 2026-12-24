-- Migration 18: Admin-Only Order Creation RPC (WhatsApp-First Workflow)
-- Unapplied migration. Preserves existing confirm_order() and cancel_order() behavior.
-- Does NOT deduct stock or increment coupon uses_count; confirm_order() remains the single commit gate.

CREATE OR REPLACE FUNCTION public.admin_create_order(
  p_customer_name text,
  p_customer_phone text,
  p_items jsonb,
  p_customer_email text DEFAULT NULL,
  p_user_id uuid DEFAULT NULL,
  p_currency_code text DEFAULT 'TND',
  p_shipping_method_id uuid DEFAULT NULL,
  p_shipping_minor integer DEFAULT NULL,
  p_shipping_address jsonb DEFAULT NULL,
  p_coupon_code text DEFAULT NULL,
  p_manual_payment_note text DEFAULT NULL,
  p_admin_notes text DEFAULT NULL,
  p_inquiry_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_customer_name text;
  v_customer_phone text;
  v_customer_email text;
  v_currency char(3);
  v_manual_payment_note text;
  v_admin_notes text;
  v_raw_elem jsonb;
  v_variant_id uuid;
  v_seen_variants uuid[] := ARRAY[]::uuid[];
  v_qty integer;
  v_unit_price_minor bigint;
  v_line_total_minor bigint;
  v_variant record;
  v_resolved_items jsonb := '[]'::jsonb;
  v_subtotal_minor bigint := 0;
  v_shipping_method public.shipping_methods%ROWTYPE;
  v_shipping_minor integer := 0;
  v_shipping_name text := NULL;
  v_coupon_code text;
  v_coupon public.coupons%ROWTYPE;
  v_discount_minor integer := 0;
  v_total_minor bigint := 0;
  v_inquiry public.inquiries%ROWTYPE;
  v_order_id uuid;
  v_order_number text;
  v_max_int constant bigint := 2147483647;
BEGIN
  -- 1. Strict admin-only authorization (never trusts client metadata or roles)
  IF NOT (SELECT public.is_admin()) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  -- 2. Customer identity and contact validation (matches orders_phone_intl_check from migration 17)
  v_customer_name := trim(COALESCE(p_customer_name, ''));
  IF char_length(v_customer_name) < 1 OR char_length(v_customer_name) > 200 THEN
    RAISE EXCEPTION 'invalid_customer_name';
  END IF;

  v_customer_phone := trim(COALESCE(p_customer_phone, ''));
  IF v_customer_phone !~ '^\+[1-9][0-9]{6,14}$' THEN
    RAISE EXCEPTION 'invalid_customer_phone';
  END IF;

  v_customer_email := NULLIF(trim(COALESCE(p_customer_email, '')), '');
  IF v_customer_email IS NOT NULL AND (
    char_length(v_customer_email) > 254
    OR v_customer_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ) THEN
    RAISE EXCEPTION 'invalid_customer_email';
  END IF;

  IF p_user_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
      RAISE EXCEPTION 'customer_not_found';
    END IF;
  END IF;

  -- 3. Currency validation (matches orders.currency_code CHECK in migration 08)
  IF upper(trim(COALESCE(p_currency_code, 'TND'))) <> 'TND' THEN
    RAISE EXCEPTION 'invalid_currency';
  END IF;
  v_currency := 'TND';

  -- 4. Optional address and note validation
  IF p_shipping_address IS NOT NULL AND jsonb_typeof(p_shipping_address) <> 'object' THEN
    RAISE EXCEPTION 'invalid_shipping_address';
  END IF;

  v_manual_payment_note := NULLIF(trim(COALESCE(p_manual_payment_note, '')), '');
  IF v_manual_payment_note IS NOT NULL AND char_length(v_manual_payment_note) > 1000 THEN
    RAISE EXCEPTION 'invalid_manual_payment_note';
  END IF;

  v_admin_notes := NULLIF(trim(COALESCE(p_admin_notes, '')), '');
  IF v_admin_notes IS NOT NULL AND char_length(v_admin_notes) > 2000 THEN
    RAISE EXCEPTION 'invalid_admin_notes';
  END IF;

  -- 5. Validate p_items array (explicit admin-agreed unit prices; no silent variant merging)
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'empty_items';
  END IF;

  IF jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'too_many_items';
  END IF;

  FOR v_raw_elem IN
    SELECT elem FROM jsonb_array_elements(p_items) AS elem
  LOOP
    IF jsonb_typeof(v_raw_elem) <> 'object' THEN
      RAISE EXCEPTION 'invalid_item';
    END IF;

    IF COALESCE(v_raw_elem->>'variant_id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
      RAISE EXCEPTION 'invalid_variant_id';
    END IF;
    v_variant_id := (v_raw_elem->>'variant_id')::uuid;

    IF v_variant_id = ANY(v_seen_variants) THEN
      RAISE EXCEPTION 'duplicate_variant: %', v_variant_id;
    END IF;
    v_seen_variants := array_append(v_seen_variants, v_variant_id);

    IF jsonb_typeof(v_raw_elem->'quantity') IS DISTINCT FROM 'number'
       OR COALESCE(v_raw_elem->>'quantity', '') !~ '^[1-9][0-9]?$'
    THEN
      RAISE EXCEPTION 'invalid_quantity';
    END IF;
    v_qty := (v_raw_elem->>'quantity')::integer;

    IF jsonb_typeof(v_raw_elem->'unit_price_minor') IS DISTINCT FROM 'number'
       OR COALESCE(v_raw_elem->>'unit_price_minor', '') !~ '^(0|[1-9][0-9]*)$'
    THEN
      RAISE EXCEPTION 'invalid_unit_price';
    END IF;
    v_unit_price_minor := (v_raw_elem->>'unit_price_minor')::bigint;

    IF v_unit_price_minor < 0 OR v_unit_price_minor > v_max_int THEN
      RAISE EXCEPTION 'invalid_unit_price';
    END IF;

    v_line_total_minor := v_unit_price_minor * v_qty;
    IF v_line_total_minor > v_max_int THEN
      RAISE EXCEPTION 'amount_overflow';
    END IF;

    SELECT
      pv.id AS variant_id,
      pv.product_id,
      pv.sku,
      pv.title AS variant_title,
      pv.options,
      p.name AS product_name,
      p.product_type
    INTO v_variant
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_variant_id
      AND pv.is_active = true
      AND pv.deleted_at IS NULL
      AND p.status = 'active'
      AND p.deleted_at IS NULL;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'variant_unavailable: %', v_variant_id;
    END IF;

    v_subtotal_minor := v_subtotal_minor + v_line_total_minor;
    IF v_subtotal_minor > v_max_int THEN
      RAISE EXCEPTION 'amount_overflow';
    END IF;

    v_resolved_items := v_resolved_items || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_variant.product_id,
        'variant_id', v_variant.variant_id,
        'sku_snapshot', v_variant.sku,
        'product_name_snapshot', v_variant.product_name,
        'variant_title_snapshot', v_variant.variant_title,
        'variant_options_snapshot', v_variant.options,
        'product_type_snapshot', v_variant.product_type,
        'unit_price_minor', v_unit_price_minor::integer,
        'quantity', v_qty,
        'line_total_minor', v_line_total_minor::integer
      )
    );
  END LOOP;

  -- 6. Shipping validation and optional admin-agreed shipping cost override
  IF p_shipping_minor IS NOT NULL AND p_shipping_minor < 0 THEN
    RAISE EXCEPTION 'invalid_shipping_amount';
  END IF;

  IF p_shipping_method_id IS NOT NULL THEN
    SELECT *
    INTO v_shipping_method
    FROM public.shipping_methods
    WHERE id = p_shipping_method_id
      AND is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'shipping_method_invalid';
    END IF;

    IF v_shipping_method.currency_code <> v_currency THEN
      RAISE EXCEPTION 'currency_mismatch';
    END IF;

    v_shipping_name := v_shipping_method.name;
    v_shipping_minor := COALESCE(p_shipping_minor, v_shipping_method.price_minor);
  ELSE
    v_shipping_minor := COALESCE(p_shipping_minor, 0);
  END IF;

  -- 7. Optional coupon validation (exact formula parity with confirm_order() in migration 14)
  --    Redemption record and uses_count increment happen exclusively in confirm_order().
  v_coupon_code := NULLIF(upper(trim(COALESCE(p_coupon_code, ''))), '');
  IF v_coupon_code IS NOT NULL THEN
    SELECT *
    INTO v_coupon
    FROM public.coupons
    WHERE code = v_coupon_code
    FOR UPDATE;

    IF NOT FOUND
       OR NOT v_coupon.is_active
       OR (v_coupon.starts_at IS NOT NULL AND now() < v_coupon.starts_at)
       OR (v_coupon.ends_at IS NOT NULL AND now() > v_coupon.ends_at)
       OR v_subtotal_minor < v_coupon.min_order_minor
       OR (v_coupon.max_uses IS NOT NULL AND v_coupon.uses_count >= v_coupon.max_uses)
       OR (v_coupon.discount_type = 'fixed_amount' AND v_coupon.currency_code <> v_currency)
    THEN
      RAISE EXCEPTION 'coupon_invalid';
    END IF;

    IF v_coupon.discount_type = 'fixed_amount' THEN
      v_discount_minor := LEAST(v_coupon.discount_value, v_subtotal_minor)::integer;
    ELSE
      v_discount_minor := ((v_subtotal_minor * v_coupon.discount_value) / 100)::integer;
    END IF;
  END IF;

  -- 8. Server-side total calculation and integer bounds check
  v_total_minor := v_subtotal_minor - v_discount_minor + v_shipping_minor;
  IF v_total_minor < 0 OR v_total_minor > v_max_int THEN
    RAISE EXCEPTION 'amount_overflow';
  END IF;

  -- 9. Optional inquiry validation and row lock before writing order
  IF p_inquiry_id IS NOT NULL THEN
    SELECT *
    INTO v_inquiry
    FROM public.inquiries
    WHERE id = p_inquiry_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'inquiry_not_found';
    END IF;

    IF v_inquiry.status = 'converted' OR v_inquiry.converted_order_id IS NOT NULL THEN
      RAISE EXCEPTION 'inquiry_already_converted';
    END IF;

    IF v_inquiry.status = 'closed' THEN
      RAISE EXCEPTION 'inquiry_closed';
    END IF;
  END IF;

  -- 10. Atomic insert of pending order (order_number assigned by trg_orders_assign_number)
  INSERT INTO public.orders (
    user_id,
    customer_name,
    customer_phone,
    customer_email,
    status,
    manual_payment_note,
    currency_code,
    subtotal_minor,
    discount_minor,
    shipping_minor,
    total_minor,
    shipping_method_name_snapshot,
    shipping_address_snapshot,
    coupon_code_snapshot,
    admin_notes
  )
  VALUES (
    p_user_id,
    v_customer_name,
    v_customer_phone,
    v_customer_email,
    'pending',
    v_manual_payment_note,
    v_currency,
    v_subtotal_minor::integer,
    v_discount_minor,
    v_shipping_minor,
    v_total_minor::integer,
    v_shipping_name,
    p_shipping_address,
    v_coupon_code,
    v_admin_notes
  )
  RETURNING id, order_number INTO v_order_id, v_order_number;

  -- 11. Atomic insert of immutable order_items snapshots (no inventory deduction here)
  INSERT INTO public.order_items (
    order_id,
    product_id,
    variant_id,
    sku_snapshot,
    product_name_snapshot,
    variant_title_snapshot,
    variant_options_snapshot,
    product_type_snapshot,
    unit_price_minor,
    quantity,
    line_total_minor
  )
  SELECT
    v_order_id,
    (item->>'product_id')::uuid,
    (item->>'variant_id')::uuid,
    item->>'sku_snapshot',
    item->>'product_name_snapshot',
    item->>'variant_title_snapshot',
    COALESCE(item->'variant_options_snapshot', '{}'::jsonb),
    item->>'product_type_snapshot',
    (item->>'unit_price_minor')::integer,
    (item->>'quantity')::integer,
    (item->>'line_total_minor')::integer
  FROM jsonb_array_elements(v_resolved_items) AS item;

  -- 12. Optional inquiry conversion
  IF p_inquiry_id IS NOT NULL THEN
    UPDATE public.inquiries
    SET status = 'converted',
        converted_order_id = v_order_id
    WHERE id = p_inquiry_id;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'status', 'pending',
    'currency_code', v_currency,
    'subtotal_minor', v_subtotal_minor::integer,
    'discount_minor', v_discount_minor,
    'shipping_minor', v_shipping_minor,
    'total_minor', v_total_minor::integer,
    'inquiry_converted', (p_inquiry_id IS NOT NULL)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_order(
  text, text, jsonb, text, uuid, text, uuid, integer, jsonb, text, text, text, uuid
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_create_order(
  text, text, jsonb, text, uuid, text, uuid, integer, jsonb, text, text, text, uuid
) TO authenticated;
