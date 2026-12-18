-- Migration 01: Extensions, Domain Enums, and Core Helper Functions
-- Not applied to Supabase; local migration source of truth.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;

-- Format human-readable prefixed sequence numbers without 4-digit truncation
CREATE OR REPLACE FUNCTION public.format_prefixed_number(p_prefix text, p_num bigint)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT p_prefix || '-' || CASE
    WHEN p_num < 10000 THEN lpad(p_num::text, 4, '0')
    ELSE p_num::text
  END;
$$;

REVOKE ALL ON FUNCTION public.format_prefixed_number(text, bigint) FROM PUBLIC;
