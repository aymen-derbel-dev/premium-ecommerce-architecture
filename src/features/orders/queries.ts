import "server-only";

import { createClient } from "@/lib/supabase/server";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
import type {
  CustomerOrderDetail,
  CustomerOrderSummary,
  OrderStatus,
} from "@/features/orders/types";

interface DbOrderRow {
  id: string;
  order_number: string;
  status: OrderStatus;
  currency_code: string;
  subtotal_minor: number;
  discount_minor: number;
  shipping_minor: number;
  total_minor: number;
  placed_at: string;
  shipping_method_name_snapshot?: string | null;
  shipping_address_snapshot?: Record<string, unknown> | null;
  order_items?: {
    id: string;
    sku_snapshot: string;
    product_name_snapshot: string;
    variant_title_snapshot: string;
    product_type_snapshot: "physical" | "digital";
    unit_price_minor: number;
    quantity: number;
    line_total_minor: number;
  }[];
  shipments?: {
    id: string;
    shipping_method_name_snapshot: string;
    status: string;
    carrier: string | null;
    tracking_number: string | null;
    shipped_at: string | null;
    delivered_at: string | null;
  }[];
}

function isSchemaUnavailable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("Could not find the table"))
  );
}

export async function getOwnOrders(): Promise<{
  orders: CustomerOrderSummary[];
  unavailable?: boolean;
}> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { orders: [] };
  }

  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor, placed_at"
    )
    .eq("user_id", user.id)
    .order("placed_at", { ascending: false });

  if (error) {
    if (isSchemaUnavailable(error)) {
      return { orders: [], unavailable: true };
    }
    throw new Error(error.message);
  }

  const orders: CustomerOrderSummary[] = ((data ?? []) as DbOrderRow[]).map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    currencyCode: row.currency_code,
    subtotalMinor: row.subtotal_minor,
    discountMinor: row.discount_minor,
    shippingMinor: row.shipping_minor,
    totalMinor: row.total_minor,
    placedAt: row.placed_at,
  }));

  return { orders };
}

export async function getOwnOrderById(orderId: string): Promise<{
  order: CustomerOrderDetail | null;
  unavailable?: boolean;
}> {
  if (!UUID_REGEX.test(orderId)) {
    return { order: null };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { order: null };
  }

  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor, placed_at,
      shipping_method_name_snapshot, shipping_address_snapshot,
      order_items ( id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot, unit_price_minor, quantity, line_total_minor ),
      shipments ( id, shipping_method_name_snapshot, status, carrier, tracking_number, shipped_at, delivered_at )
    `
    )
    .eq("id", orderId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    if (isSchemaUnavailable(error)) {
      return { order: null, unavailable: true };
    }
    throw new Error(error.message);
  }

  if (!data) {
    return { order: null };
  }

  const row = data as unknown as DbOrderRow;
  return {
    order: {
      id: row.id,
      orderNumber: row.order_number,
      status: row.status,
      currencyCode: row.currency_code,
      subtotalMinor: row.subtotal_minor,
      discountMinor: row.discount_minor,
      shippingMinor: row.shipping_minor,
      totalMinor: row.total_minor,
      placedAt: row.placed_at,
      shippingMethodNameSnapshot: row.shipping_method_name_snapshot ?? null,
      shippingAddressSnapshot: row.shipping_address_snapshot ?? null,
      items: (row.order_items ?? []).map((item) => ({
        id: item.id,
        skuSnapshot: item.sku_snapshot,
        productNameSnapshot: item.product_name_snapshot,
        variantTitleSnapshot: item.variant_title_snapshot,
        productTypeSnapshot: item.product_type_snapshot,
        unitPriceMinor: item.unit_price_minor,
        quantity: item.quantity,
        lineTotalMinor: item.line_total_minor,
      })),
      shipments: (row.shipments ?? []).map((s) => ({
        id: s.id,
        shippingMethodNameSnapshot: s.shipping_method_name_snapshot,
        status: s.status,
        carrier: s.carrier,
        trackingNumber: s.tracking_number,
        shippedAt: s.shipped_at,
        deliveredAt: s.delivered_at,
      })),
    },
  };
}
