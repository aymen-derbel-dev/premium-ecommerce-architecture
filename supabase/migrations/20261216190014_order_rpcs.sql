-- Migration 14: Atomic Order Confirmation & Cancellation RPCs

CREATE OR REPLACE FUNCTION public.confirm_order(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item record;
  v_item_count integer := 0;
  v_items_subtotal integer := 0;
  v_coupon public.coupons%ROWTYPE;
  v_expected_discount integer;
  v_discount_applied integer;
BEGIN
  IF NOT (SELECT public.is_admin()) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  IF v_order.status = 'confirmed' THEN
    RETURN jsonb_build_object(
      'order_id', p_order_id,
      'status', 'confirmed',
      'changed', false
    );
  END IF;

  IF v_order.status <> 'pending' THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;

  -- Lock inventory in deterministic variant_id order to avoid deadlocks
  FOR v_item IN
    SELECT
      oi.id AS order_item_id,
      oi.variant_id,
      oi.sku_snapshot,
      oi.quantity,
      oi.line_total_minor,
      ii.track_inventory
    FROM public.order_items oi
    LEFT JOIN public.inventory_items ii ON ii.variant_id = oi.variant_id
    WHERE oi.order_id = p_order_id
    ORDER BY oi.variant_id ASC NULLS LAST, oi.id ASC
  LOOP
    v_item_count := v_item_count + 1;
    v_items_subtotal := v_items_subtotal + v_item.line_total_minor;
    IF v_item.variant_id IS NOT NULL AND COALESCE(v_item.track_inventory, false) THEN
      BEGIN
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
          'order_deduction',
          -v_item.quantity,
          'order',
          p_order_id,
          v_item.order_item_id,
          (SELECT auth.uid()),
          'Order confirmed: ' || v_order.order_number
        );
      EXCEPTION
        WHEN check_violation THEN
          RAISE EXCEPTION 'insufficient_stock: %', v_item.sku_snapshot;
      END;
    END IF;
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'empty_order';
  END IF;

  IF v_items_subtotal <> v_order.subtotal_minor THEN
    RAISE EXCEPTION 'subtotal_mismatch';
  END IF;

  -- Validate and record coupon redemption once if coupon_code_snapshot is set
  IF v_order.coupon_code_snapshot IS NOT NULL THEN
    SELECT *
    INTO v_coupon
    FROM public.coupons
    WHERE code = v_order.coupon_code_snapshot
    FOR UPDATE;

    IF NOT FOUND
       OR NOT v_coupon.is_active
       OR (v_coupon.starts_at IS NOT NULL AND now() < v_coupon.starts_at)
       OR (v_coupon.ends_at IS NOT NULL AND now() > v_coupon.ends_at)
       OR v_order.subtotal_minor < v_coupon.min_order_minor
       OR (v_coupon.max_uses IS NOT NULL AND v_coupon.uses_count >= v_coupon.max_uses)
       OR (v_coupon.discount_type = 'fixed_amount' AND v_coupon.currency_code <> v_order.currency_code)
    THEN
      RAISE EXCEPTION 'coupon_invalid';
    END IF;

    IF v_coupon.discount_type = 'fixed_amount' THEN
      v_expected_discount := LEAST(v_coupon.discount_value, v_order.subtotal_minor);
    ELSE
      v_expected_discount := ((v_order.subtotal_minor::bigint * v_coupon.discount_value) / 100)::integer;
    END IF;

    IF v_order.discount_minor <> v_expected_discount THEN
      RAISE EXCEPTION 'coupon_discount_mismatch';
    END IF;

    v_discount_applied := v_expected_discount;

    INSERT INTO public.coupon_redemptions (coupon_id, order_id, user_id, discount_applied_minor)
    VALUES (v_coupon.id, p_order_id, v_order.user_id, v_discount_applied)
    ON CONFLICT (order_id) DO NOTHING;

    IF FOUND THEN
      UPDATE public.coupons
      SET uses_count = uses_count + 1
      WHERE id = v_coupon.id;
    END IF;
  END IF;

  UPDATE public.orders
  SET status = 'confirmed',
      confirmed_at = now()
  WHERE id = p_order_id;

  RETURN jsonb_build_object(
    'order_id', p_order_id,
    'status', 'confirmed',
    'changed', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_order(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.cancel_order(p_order_id uuid, p_reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_reason text;
  v_item record;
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
      'changed', false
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

  UPDATE public.orders
  SET status = 'cancelled',
      cancelled_at = now(),
      cancel_reason = v_reason
  WHERE id = p_order_id;

  RETURN jsonb_build_object(
    'order_id', p_order_id,
    'status', 'cancelled',
    'changed', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_order(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order(uuid, text) TO authenticated;
