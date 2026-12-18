-- Migration 06: Coupons (TND Millimes & Percentage)

CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed_amount')),
  discount_value integer NOT NULL CHECK (discount_value > 0),
  currency_code char(3) DEFAULT 'TND' CHECK (currency_code IS NULL OR currency_code = 'TND'),
  min_order_minor integer NOT NULL DEFAULT 0 CHECK (min_order_minor >= 0),
  max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
  uses_count integer NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coupons_percentage_cap_check
    CHECK (discount_type <> 'percentage' OR discount_value <= 100),
  CONSTRAINT coupons_fixed_currency_check
    CHECK (discount_type <> 'fixed_amount' OR currency_code IS NOT NULL),
  CONSTRAINT coupons_uses_cap_check
    CHECK (max_uses IS NULL OR uses_count <= max_uses),
  CONSTRAINT coupons_date_range_check
    CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE TRIGGER trg_coupons_updated_at
  BEFORE UPDATE ON public.coupons
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
