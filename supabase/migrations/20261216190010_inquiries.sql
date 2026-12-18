-- Migration 10: Admin-Only Manual WhatsApp Inquiries Log

CREATE SEQUENCE public.inquiry_number_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE public.inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inquiry_number text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name text,
  contact_phone text,
  contact_email text,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  sku_snapshot text,
  product_name_snapshot text,
  variant_title_snapshot text,
  requested_quantity integer NOT NULL DEFAULT 1 CHECK (requested_quantity > 0),
  message_text text,
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'contacted', 'negotiating', 'converted', 'closed')),
  admin_notes text,
  converted_order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inquiries_phone_tn_check
    CHECK (contact_phone IS NULL OR contact_phone ~ '^\+216[0-9]{8}$')
);

CREATE INDEX idx_inquiries_status_created ON public.inquiries (status, created_at DESC);
CREATE INDEX idx_inquiries_user_id ON public.inquiries (user_id);
CREATE INDEX idx_inquiries_product_id ON public.inquiries (product_id);
CREATE INDEX idx_inquiries_variant_id ON public.inquiries (variant_id);
CREATE INDEX idx_inquiries_converted_order_id ON public.inquiries (converted_order_id);

CREATE TRIGGER trg_inquiries_updated_at
  BEFORE UPDATE ON public.inquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Assign human-readable inquiry_number via SECURITY DEFINER trigger (always overwrites caller input)
CREATE OR REPLACE FUNCTION public.assign_inquiry_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.inquiry_number := public.format_prefixed_number('INQ', nextval('public.inquiry_number_seq'));
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_inquiry_number() FROM PUBLIC;

CREATE TRIGGER trg_inquiries_assign_number
  BEFORE INSERT ON public.inquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_inquiry_number();
