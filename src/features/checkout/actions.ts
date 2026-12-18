"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkoutQuoteRequestSchema, placeOrderSchema } from "@/features/checkout/schemas";
import type { CheckoutQuoteResult, PlaceOrderResult } from "@/features/checkout/types";
import type { ShippingMethodOption } from "@/features/shipping/types";

interface DbVariantQuoteRow {
  id: string;
  product_id: string;
  sku: string;
  title: string;
  is_active: boolean;
  deleted_at: string | null;
  products: {
    name: string;
    status: string;
    deleted_at: string | null;
  } | null;
}

interface DbStockRow {
  variant_id: string;
  stock_status: "in_stock" | "low_stock" | "out_of_stock";
}

interface DbShippingRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price_minor: number;
  currency_code: string;
}

export async function getActiveShippingMethods(): Promise<{
  methods: ShippingMethodOption[];
  unavailable?: boolean;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("shipping_methods")
      .select("id, code, name, description, price_minor, currency_code")
      .eq("is_active", true)
      .order("price_minor", { ascending: true });

    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205") {
        return { methods: [], unavailable: true };
      }
      throw new Error(error.message);
    }

    const methods = ((data ?? []) as DbShippingRow[]).map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      description: row.description,
      priceMinor: row.price_minor,
      currencyCode: row.currency_code,
    }));

    return { methods };
  } catch {
    return { methods: [], unavailable: true };
  }
}

export async function getCheckoutQuoteAction(rawInput: unknown): Promise<CheckoutQuoteResult> {
  const parsed = checkoutQuoteRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message || "Invalid checkout items.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "Authentication required." };
  }

  const variantIds = Array.from(new Set(parsed.data.items.map((i) => i.variantId)));

  const [variantsRes, stockRes, shippingRes] = await Promise.all([
    supabase
      .from("product_variants")
      .select(
        "id, product_id, sku, title, is_active, deleted_at, products ( name, status, deleted_at )"
      )
      .in("id", variantIds),
    supabase
      .from("product_variant_stock_status")
      .select("variant_id, stock_status")
      .in("variant_id", variantIds),
    parsed.data.shippingMethodId
      ? supabase
          .from("shipping_methods")
          .select("id, name, price_minor, currency_code")
          .eq("id", parsed.data.shippingMethodId)
          .eq("is_active", true)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (variantsRes.error) {
    return { ok: false, message: "Unable to verify catalog pricing right now." };
  }
  if (stockRes.error) {
    return { ok: false, message: "Unable to verify stock availability right now." };
  }
  if (shippingRes.error || (parsed.data.shippingMethodId && !shippingRes.data)) {
    return { ok: false, message: "Selected shipping method is invalid or unavailable." };
  }

  const variantMap = new Map<string, DbVariantQuoteRow>();
  for (const v of (variantsRes.data ?? []) as unknown as DbVariantQuoteRow[]) {
    variantMap.set(v.id, v);
  }

  const stockMap = new Map<string, DbStockRow["stock_status"]>();
  for (const s of (stockRes.data ?? []) as DbStockRow[]) {
    stockMap.set(s.variant_id, s.stock_status);
  }

  const quantityByVariant = new Map<string, number>();
  for (const item of parsed.data.items) {
    quantityByVariant.set(
      item.variantId,
      Math.min(99, (quantityByVariant.get(item.variantId) ?? 0) + item.quantity)
    );
  }

  const quotedItems = [];

  for (const [variantId, quantity] of quantityByVariant.entries()) {
    const variant = variantMap.get(variantId);
    if (
      !variant ||
      !variant.is_active ||
      variant.deleted_at ||
      !variant.products ||
      variant.products.status !== "active" ||
      variant.products.deleted_at
    ) {
      return { ok: false, message: "One or more selected items are no longer available." };
    }

    if (stockMap.get(variantId) === "out_of_stock") {
      return { ok: false, message: `${variant.sku} is currently out of stock.` };
    }

    quotedItems.push({
      variantId: variant.id,
      productId: variant.product_id,
      productName: variant.products.name,
      variantTitle: variant.title,
      sku: variant.sku,
      unitPriceMinor: 0,
      quantity,
      lineTotalMinor: 0,
      currencyCode: "TND",
    });
  }

  const shippingData = shippingRes.data as DbShippingRow | null;
  const shippingMinor = shippingData?.price_minor ?? 0;
  const resolvedCurrency = shippingData?.currency_code ?? "TND";

  return {
    ok: true,
    quote: {
      items: quotedItems,
      currencyCode: resolvedCurrency,
      subtotalMinor: 0,
      discountMinor: 0,
      shippingMinor,
      totalMinor: shippingMinor,
      appliedCouponCode: parsed.data.couponCode ?? null,
      shippingMethodName: shippingData?.name ?? null,
    },
  };
}

function mapPlaceOrderError(message: string): string {
  if (message.includes("unauthenticated")) return "Please sign in to place an order.";
  if (message.includes("empty_cart")) return "Your cart is empty.";
  if (message.includes("address_not_found")) return "Selected shipping address was not found.";
  if (message.includes("shipping_method_invalid"))
    return "Selected shipping method is unavailable.";
  if (message.includes("invalid_quantity")) return "One or more item quantities are invalid.";
  if (message.includes("variant_unavailable"))
    return "One or more selected variants are unavailable.";
  if (message.includes("currency_mismatch"))
    return "Items and shipping method must use the same currency.";
  if (message.includes("insufficient_stock"))
    return "Insufficient stock for one or more items in your cart.";
  if (message.includes("coupon_invalid"))
    return "The entered coupon code is invalid, expired, or ineligible.";
  if (message.includes("idempotency_key_conflict"))
    return "This checkout request conflicts with a previous submission. Please refresh and try again.";
  if (message.includes("invalid_idempotency_key"))
    return "Invalid checkout submission reference. Please refresh and try again.";
  return "Unable to place order right now. Please try again.";
}

export async function placeOrderAction(rawInput: unknown): Promise<PlaceOrderResult> {
  const parsed = placeOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message || "Invalid checkout submission.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, message: "Authentication required." };
  }

  const rpcItems = parsed.data.items.map((item) => ({
    variant_id: item.variantId,
    quantity: item.quantity,
  }));

  const { data, error } = await supabase.rpc("place_order", {
    p_items: rpcItems,
    p_shipping_address_id: parsed.data.shippingAddressId,
    p_shipping_method_id: parsed.data.shippingMethodId ?? null,
    p_coupon_code: parsed.data.couponCode ?? null,
    p_idempotency_key: parsed.data.idempotencyKey,
  });

  if (error) {
    return {
      ok: false,
      message: mapPlaceOrderError(error.message),
    };
  }

  const result = data as {
    order_id: string;
    order_number: string;
    duplicate?: boolean;
  } | null;

  if (!result?.order_id) {
    return { ok: false, message: "Order creation did not return a valid reference." };
  }

  revalidatePath("/account");
  revalidatePath("/account/orders");

  return {
    ok: true,
    message: result.duplicate ? "Order already submitted." : "Order placed successfully.",
    orderId: result.order_id,
    orderNumber: result.order_number,
    duplicate: Boolean(result.duplicate),
  };
}
