-- Migration 15: Append-Only Audit Logs (Orders Status Changes & Manual Inventory Movements)

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid,
  action text NOT NULL CHECK (action IN ('order_status_changed', 'inventory_manual_movement')),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  old_data jsonb,
  new_data jsonb,
  reason text
);

CREATE INDEX idx_audit_logs_entity_created ON public.audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs (created_at DESC);

-- Strict append-only grants: no INSERT/UPDATE/DELETE for anon or authenticated
REVOKE ALL ON TABLE public.audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.audit_logs TO authenticated;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "audit_logs_select_admin"
  ON public.audit_logs FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

-- Writer 1: AFTER UPDATE OF status on public.orders (zero PII in old_data/new_data)
CREATE OR REPLACE FUNCTION public.audit_order_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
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
      'order_status_changed',
      'order',
      NEW.id,
      jsonb_build_object('status', OLD.status),
      jsonb_build_object('status', NEW.status),
      CASE WHEN NEW.status = 'cancelled' THEN NEW.cancel_reason ELSE NULL END
    );
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_order_status_change() FROM PUBLIC;

CREATE TRIGGER trg_orders_audit_status
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_order_status_change();

-- Writer 2: AFTER INSERT on public.inventory_movements (manual movements without order_item_id only)
CREATE OR REPLACE FUNCTION public.audit_manual_inventory_movement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.order_item_id IS NULL THEN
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
      COALESCE(NEW.actor_user_id, (SELECT auth.uid())),
      'inventory_manual_movement',
      'inventory_movement',
      NEW.id,
      NULL,
      jsonb_build_object(
        'variant_id', NEW.variant_id,
        'movement_type', NEW.movement_type,
        'quantity_delta', NEW.quantity_delta
      ),
      NEW.note
    );
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_manual_inventory_movement() FROM PUBLIC;

CREATE TRIGGER trg_inventory_movements_audit_manual
  AFTER INSERT ON public.inventory_movements
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_manual_inventory_movement();
