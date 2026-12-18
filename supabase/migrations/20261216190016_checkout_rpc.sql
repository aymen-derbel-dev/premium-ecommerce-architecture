-- Migration 16: Idempotent Customer Checkout (place_order) & Pending Self-Cancel (cancel_own_order)
-- Not applied to Supabase; preserves default-deny RLS on orders/order_items/inventory/coupons.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS idempotency_payload_hash text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_user_idempotency
  ON public.orders (user_id, idempotency_key)
  WHERE user_id IS NOT NULL AND idempotency_key IS NOT NULL;

CREATE OR REPLACE FUNCTION public.place_order(
  p_items jsonb,
  p_shipping_address_id uuid,
  p_shipping_method_id uuid DEFAULT NULL,
  p_coupon_code text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_idem_key text;
  v_payload_hash text;
  v_norm_items jsonb;
  v_raw_elem jsonb;
  v_existing public.orders%ROWTYPE;
  v_address public.addresses%ROWTYPE;
  v_profile_email text;
  v_shipping_method public.shipping_methods%ROWTYPE;
  v_shipping_minor integer := 0;
  v_shipping_name text := NULL;
  v_currency char(3) := NULL;
  v_subtotal_minor bigint := 0;
  v_discount_minor integer := 0;
  v_total_minor bigint := 0;
  v_coupon public.coupons%ROWTYPE;
  v_coupon_code text;
  v_item record;
  v_variant record;
  v_available integer;
  v_track boolean;
  v_order_id uuid;
  v_order_number text;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'empty_cart';
  END IF;

  IF jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'invalid_quantity';
  END IF;

  -- Strictly validate every element before casting or aggregating
  FOR v_raw_elem IN
    SELECT elem FROM jsonb_array_elements(p_items) AS elem
  LOOP
    IF jsonb_typeof(v_raw_elem) <> 'object'
       OR COALESCE(v_raw_elem->>'variant_id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       OR COALESCE(v_raw_elem->>'quantity', '') !~ '^[1-9][0-9]?$'
    THEN
      RAISE EXCEPTION 'invalid_quantity';
    END IF;
  END LOOP;

  SELECT jsonb_agg(
    jsonb_build_object('variant_id', s.variant_id, 'quantity', s.qty)
    ORDER BY s.variant_id ASC
  )
  INTO v_norm_items
  FROM (
    SELECT
      (elem->>'variant_id')::uuid AS variant_id,
      sum((elem->>'quantity')::integer)::integer AS qty
    FROM jsonb_array_elements(p_items) AS elem
    GROUP BY (elem->>'variant_id')::uuid
  ) s;

  v_coupon_code := NULLIF(upper(trim(COALESCE(p_coupon_code, ''))), '');
  v_idem_key := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');

  IF v_idem_key IS NOT NULL THEN
    IF char_length(v_idem_key) < 8 OR char_length(v_idem_key) > 128 THEN
      RAISE EXCEPTION 'invalid_idempotency_key';
    END IF;

    v_payload_hash := encode(
      sha256(
        convert_to(
          jsonb_build_object(
            'items', v_norm_items,
            'shipping_address_id', p_shipping_address_id,
            'shipping_method_id', p_shipping_method_id,
            'coupon_code', v_coupon_code
          )::text,
          'UTF8'
        )
      ),
      'hex'
    );

    SELECT *
    INTO v_existing
    FROM public.orders
    WHERE user_id = v_user_id
      AND idempotency_key = v_idem_key
    FOR UPDATE;

    IF FOUND THEN
      IF v_existing.idempotency_payload_hash IS DISTINCT FROM v_payload_hash THEN
        RAISE EXCEPTION 'idempotency_key_conflict';
      END IF;

      RETURN jsonb_build_object(
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'status', v_existing.status,
        'total_minor', v_existing.total_minor,
        'currency_code', v_existing.currency_code,
        'duplicate', true
      );
    END IF;
  END IF;

  -- Verify shipping address belongs to authenticated user
  SELECT *
  INTO v_address
  FROM public.addresses
  WHERE id = p_shipping_address_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'address_not_found';
  END IF;

  SELECT email INTO v_profile_email
  FROM public.profiles
  WHERE id = v_user_id;

  -- Verify shipping method if provided
  IF p_shipping_method_id IS NOT NULL THEN
    SELECT *
    INTO v_shipping_method
    FROM public.shipping_methods
    WHERE id = p_shipping_method_id
      AND is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'shipping_method_invalid';
    END IF;

    v_shipping_minor := v_shipping_method.price_minor;
    v_shipping_name := v_shipping_method.name;
    v_currency := v_shipping_method.currency_code;
  END IF;

  -- Validate requested items, lock inventory deterministically, and compute authoritative subtotal
  FOR v_item IN
    SELECT
      (elem->>'variant_id')::uuid AS variant_id,
      sum((elem->>'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    GROUP BY (elem->>'variant_id')::uuid
    ORDER BY (elem->>'variant_id')::uuid ASC
  LOOP
    IF v_item.variant_id IS NULL OR v_item.quantity IS NULL OR v_item.quantity < 1 OR v_item.quantity > 99 THEN
      RAISE EXCEPTION 'invalid_quantity';
    END IF;

    SELECT
      pv.id,
      pv.product_id,
      pv.sku,
      pv.title AS variant_title,
      pv.options,
      pv.price_minor,
      pv.currency_code,
      pv.requires_shipping,
      p.name AS product_name,
      p.product_type
    INTO v_variant
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_item.variant_id
      AND pv.is_active = true
      AND pv.deleted_at IS NULL
      AND p.status = 'active'
      AND p.deleted_at IS NULL;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'variant_unavailable';
    END IF;

    IF v_currency IS NULL THEN
      v_currency := v_variant.currency_code;
    ELSIF v_currency <> v_variant.currency_code THEN
      RAISE EXCEPTION 'currency_mismatch';
    END IF;

    SELECT available_quantity, track_inventory
    INTO v_available, v_track
    FROM public.inventory_items
    WHERE variant_id = v_variant.id
    FOR UPDATE;

    IF NOT FOUND THEN
      IF v_variant.requires_shipping THEN
        RAISE EXCEPTION 'insufficient_stock: %', v_variant.sku;
      END IF;
    ELSIF v_track AND v_available < v_item.quantity THEN
      RAISE EXCEPTION 'insufficient_stock: %', v_variant.sku;
    END IF;

    v_subtotal_minor := v_subtotal_minor + (v_variant.price_minor::bigint * v_item.quantity);
  END LOOP;

  -- Validate optional coupon server-side (redemption count is recorded upon admin confirm_order)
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

  v_total_minor := v_subtotal_minor - v_discount_minor + v_shipping_minor;

  INSERT INTO public.orders (
    user_id,
    customer_name,
    customer_phone,
    customer_email,
    status,
    currency_code,
    subtotal_minor,
    discount_minor,
    shipping_minor,
    total_minor,
    shipping_method_name_snapshot,
    shipping_address_snapshot,
    coupon_code_snapshot,
    idempotency_key,
    idempotency_payload_hash
  )
  VALUES (
    v_user_id,
    v_address.recipient_name,
    v_address.phone,
    v_profile_email,
    'pending',
    v_currency,
    v_subtotal_minor::integer,
    v_discount_minor,
    v_shipping_minor,
    v_total_minor::integer,
    v_shipping_name,
    jsonb_build_object(
      'recipient_name', v_address.recipient_name,
      'governorate', v_address.governorate,
      'delegation', v_address.delegation,
      'locality', v_address.locality,
      'line1', v_address.line1,
      'line2', v_address.line2,
      'postal_code', v_address.postal_code,
      'country_code', v_address.country_code,
      'phone', v_address.phone
    ),
    v_coupon_code,
    v_idem_key,
    v_payload_hash
  )
  RETURNING id, order_number INTO v_order_id, v_order_number;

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
    pv.product_id,
    pv.id,
    pv.sku,
    p.name,
    pv.title,
    pv.options,
    p.product_type,
    pv.price_minor,
    agg.quantity,
    pv.price_minor * agg.quantity
  FROM (
    SELECT
      (elem->>'variant_id')::uuid AS variant_id,
      sum((elem->>'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(p_items) AS elem
    GROUP BY (elem->>'variant_id')::uuid
  ) agg
  JOIN public.product_variants pv ON pv.id = agg.variant_id
  JOIN public.products p ON p.id = pv.product_id
  WHERE pv.is_active = true
    AND pv.deleted_at IS NULL
    AND p.status = 'active'
    AND p.deleted_at IS NULL;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'status', 'pending',
    'total_minor', v_total_minor::integer,
    'currency_code', v_currency,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_order(jsonb, uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(jsonb, uuid, uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_own_order(p_order_id uuid, p_reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_order public.orders%ROWTYPE;
  v_reason text;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501';
  END IF;

  v_reason := trim(COALESCE(p_reason, ''));
  IF char_length(v_reason) < 3 OR char_length(v_reason) > 500 THEN
    RAISE EXCEPTION 'invalid_reason';
  END IF;

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  IF v_order.status = 'cancelled' THEN
    RETURN jsonb_build_object('order_id', p_order_id, 'status', 'cancelled', 'changed', false);
  END IF;

  IF v_order.status <> 'pending' THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;

  UPDATE public.orders
  SET status = 'cancelled',
      cancelled_at = now(),
      cancel_reason = v_reason
  WHERE id = p_order_id;

  RETURN jsonb_build_object('order_id', p_order_id, 'status', 'cancelled', 'changed', true);
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_own_order(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_own_order(uuid, text) TO authenticated;
