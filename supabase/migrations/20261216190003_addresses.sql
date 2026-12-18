-- Migration 03: Customer Addresses (Tunisia-ready, internationally extensible)

CREATE TABLE public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  address_type text NOT NULL DEFAULT 'shipping'
    CHECK (address_type IN ('shipping', 'billing', 'both')),
  recipient_name text NOT NULL,
  governorate text NOT NULL,
  delegation text,
  locality text NOT NULL,
  line1 text NOT NULL,
  line2 text,
  postal_code text,
  country_code char(2) NOT NULL DEFAULT 'TN',
  phone text NOT NULL,
  is_default_shipping boolean NOT NULL DEFAULT false,
  is_default_billing boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT addresses_phone_tn_check CHECK (phone ~ '^\+216[0-9]{8}$')
);

CREATE INDEX idx_addresses_user_id ON public.addresses (user_id);

CREATE TRIGGER trg_addresses_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
