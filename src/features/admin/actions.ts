"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { assertAdminAccess } from "@/lib/security/permissions";
import {
  adminCategorySchema,
  adminCouponSchema,
  adminCreateOrderSchema,
  adminInquiryCreateSchema,
  adminInquiryUpdateSchema,
  adminInventoryAdjustmentSchema,
  adminOrderStatusTransitionSchema,
  adminProductSchema,
  adminProductStatusSchema,
  adminStoreSettingsSchema,
  adminVariantSchema,
} from "@/features/admin/schemas";
import type { AdminActionResult, AdminCreatedOrderResult } from "@/features/admin/types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function handleAuthError(err: unknown): AdminActionResult<never> {
  if (err instanceof Error) {
    if (err.message === "UNAUTHORIZED") {
      return { ok: false, message: "Authentication required." };
    }
    if (err.message === "FORBIDDEN") {
      return { ok: false, message: "Administrator privileges required." };
    }
  }
  return { ok: false, message: "Authorization check failed." };
}

function mapAdminDbError(error: { code?: string; message?: string }, fallback: string): string {
  const msg = error.message ?? "";
  if (error.code === "23505") {
    return "A record with this unique identifier (slug, SKU, or code) already exists.";
  }
  if (error.code === "23503") {
    return "Referenced record does not exist or is still in use.";
  }
  if (error.code === "23514") {
    if (msg.includes("available_quantity")) {
      return "Adjustment rejected: stock cannot become negative.";
    }
    return "Input violates a database constraint (currency, price, or date rule).";
  }
  if (msg.includes("insufficient_stock")) {
    return "Insufficient stock to confirm this order.";
  }
  if (msg.includes("coupon_invalid") || msg.includes("coupon_discount_mismatch")) {
    return "Coupon is invalid, expired, exhausted, or discount does not match.";
  }
  if (msg.includes("empty_order")) {
    return "Cannot confirm an order with no items.";
  }
  if (msg.includes("subtotal_mismatch")) {
    return "Order subtotal does not match its line items.";
  }
  if (msg.includes("invalid_status")) {
    return "Order status cannot be transitioned in its current state.";
  }
  if (msg.includes("order_not_found")) {
    return "Order not found.";
  }
  if (msg.includes("forbidden")) {
    return "Administrator privileges required.";
  }
  if (msg.includes("invalid_customer_name")) {
    return "Customer name must be between 1 and 200 characters.";
  }
  if (msg.includes("invalid_customer_phone")) {
    return "Customer phone must be in international E.164 format (e.g. +216XXXXXXXX).";
  }
  if (msg.includes("invalid_customer_email")) {
    return "Customer email address is invalid.";
  }
  if (msg.includes("customer_not_found")) {
    return "Selected customer account was not found.";
  }
  if (msg.includes("invalid_currency") || msg.includes("currency_mismatch")) {
    return "Only TND currency is supported for this order.";
  }
  if (msg.includes("invalid_shipping_address")) {
    return "Shipping address format is invalid.";
  }
  if (msg.includes("invalid_shipping_amount")) {
    return "Shipping amount cannot be negative.";
  }
  if (msg.includes("shipping_method_invalid")) {
    return "Selected shipping method is inactive or invalid.";
  }
  if (msg.includes("invalid_manual_payment_note")) {
    return "Payment note must be 1,000 characters or fewer.";
  }
  if (msg.includes("invalid_admin_notes")) {
    return "Admin notes must be 2,000 characters or fewer.";
  }
  if (msg.includes("empty_items")) {
    return "Order must contain at least one product variant.";
  }
  if (msg.includes("too_many_items")) {
    return "Order cannot contain more than 50 line items.";
  }
  if (msg.includes("duplicate_variant")) {
    return "Duplicate product variant detected. Adjust quantity on the existing row.";
  }
  if (msg.includes("invalid_variant_id") || msg.includes("variant_unavailable")) {
    return "One or more selected variants are inactive, deleted, or unavailable.";
  }
  if (msg.includes("invalid_quantity")) {
    return "Each item quantity must be a whole number between 1 and 99.";
  }
  if (msg.includes("invalid_unit_price")) {
    return "Each unit price must be a non-negative integer in minor units.";
  }
  if (msg.includes("amount_overflow")) {
    return "Order monetary amount exceeds the supported integer range.";
  }
  if (msg.includes("inquiry_not_found")) {
    return "Selected inquiry was not found.";
  }
  if (msg.includes("inquiry_already_converted")) {
    return "Selected inquiry has already been converted to an order.";
  }
  if (msg.includes("inquiry_closed")) {
    return "Selected inquiry is closed and cannot be converted.";
  }
  if (msg.includes("invalid_item")) {
    return "One or more order items are malformed.";
  }
  return fallback;
}

export async function saveCategoryAction(
  rawInput: unknown
): Promise<AdminActionResult<{ id: string }>> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid category data." };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
    is_active: parsed.data.isActive,
    sort_order: parsed.data.sortOrder,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("categories")
      .update(payload)
      .eq("id", parsed.data.id)
      .select("id")
      .maybeSingle();
    if (error) {
      return { ok: false, message: mapAdminDbError(error, "Unable to update category.") };
    }
    if (!data) {
      return { ok: false, message: "Category not found." };
    }
    revalidatePath("/admin/categories");
    revalidatePath("/shop");
    return { ok: true, message: "Category updated.", data: { id: parsed.data.id } };
  }

  const { data, error } = await supabase.from("categories").insert(payload).select("id").single();
  if (error || !data) {
    return {
      ok: false,
      message: error
        ? mapAdminDbError(error, "Unable to create category.")
        : "Unable to create category.",
    };
  }

  revalidatePath("/admin/categories");
  revalidatePath("/shop");
  return { ok: true, message: "Category created.", data: { id: (data as { id: string }).id } };
}

export async function toggleCategoryStatusAction(
  categoryId: string,
  isActive: boolean
): Promise<AdminActionResult> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  if (!UUID_REGEX.test(categoryId)) {
    return { ok: false, message: "Invalid category ID." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .update({ is_active: isActive })
    .eq("id", categoryId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, message: mapAdminDbError(error, "Unable to update category.") };
  }
  if (!data) {
    return { ok: false, message: "Category not found." };
  }

  revalidatePath("/admin/categories");
  revalidatePath("/shop");
  return { ok: true, message: isActive ? "Category activated." : "Category deactivated." };
}

export async function deleteCategoryAction(categoryId: string): Promise<AdminActionResult> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  if (!UUID_REGEX.test(categoryId)) {
    return { ok: false, message: "Invalid category ID." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, message: mapAdminDbError(error, "Unable to delete category.") };
  }
  if (!data) {
    return { ok: false, message: "Category not found." };
  }

  revalidatePath("/admin/categories");
  revalidatePath("/shop");
  return { ok: true, message: "Category deleted." };
}

export async function saveProductAction(
  rawInput: unknown
): Promise<AdminActionResult<{ id: string }>> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminProductSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid product data." };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
    product_type: parsed.data.productType,
    status: parsed.data.status,
    currency_code: parsed.data.currencyCode,
    base_price_minor: parsed.data.basePriceMinor,
  };

  let productId = parsed.data.id;
  if (productId) {
    const { data, error } = await supabase
      .from("products")
      .update(payload)
      .eq("id", productId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();
    if (error) {
      return { ok: false, message: mapAdminDbError(error, "Unable to update product.") };
    }
    if (!data) {
      return { ok: false, message: "Product not found." };
    }
  } else {
    const { data, error } = await supabase.from("products").insert(payload).select("id").single();
    if (error || !data) {
      return {
        ok: false,
        message: error
          ? mapAdminDbError(error, "Unable to create product.")
          : "Unable to create product.",
      };
    }
    productId = (data as { id: string }).id;
  }

  const { error: delError } = await supabase
    .from("product_categories")
    .delete()
    .eq("product_id", productId);
  if (delError) {
    return {
      ok: false,
      message: mapAdminDbError(delError, "Unable to update product categories."),
    };
  }

  if (parsed.data.categoryIds.length > 0) {
    const rows = Array.from(new Set(parsed.data.categoryIds)).map((categoryId) => ({
      product_id: productId!,
      category_id: categoryId,
    }));
    const { error: insError } = await supabase.from("product_categories").insert(rows);
    if (insError) {
      return { ok: false, message: mapAdminDbError(insError, "Unable to assign categories.") };
    }
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/shop");
  return {
    ok: true,
    message: parsed.data.id ? "Product updated." : "Product created.",
    data: { id: productId },
  };
}

export async function setProductStatusAction(rawInput: unknown): Promise<AdminActionResult> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminProductStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid status." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.productId)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, message: mapAdminDbError(error, "Unable to update product status.") };
  }
  if (!data) {
    return { ok: false, message: "Product not found." };
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${parsed.data.productId}`);
  revalidatePath("/shop");
  return { ok: true, message: `Product status set to ${parsed.data.status}.` };
}

export async function saveVariantAction(
  rawInput: unknown
): Promise<AdminActionResult<{ id: string }>> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminVariantSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid variant data." };
  }

  const supabase = await createClient();
  const payload = {
    product_id: parsed.data.productId,
    sku: parsed.data.sku,
    title: parsed.data.title,
    options: parsed.data.optionsJson,
    price_minor: parsed.data.priceMinor,
    currency_code: parsed.data.currencyCode,
    is_active: parsed.data.isActive,
    requires_shipping: parsed.data.requiresShipping,
    weight_grams: parsed.data.weightGrams,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("product_variants")
      .update(payload)
      .eq("id", parsed.data.id)
      .eq("product_id", parsed.data.productId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();
    if (error) {
      return { ok: false, message: mapAdminDbError(error, "Unable to update variant.") };
    }
    if (!data) {
      return { ok: false, message: "Variant not found." };
    }
    revalidatePath(`/admin/products/${parsed.data.productId}`);
    revalidatePath("/admin/inventory");
    revalidatePath("/shop");
    return { ok: true, message: "Variant updated.", data: { id: parsed.data.id } };
  }

  const { data, error } = await supabase
    .from("product_variants")
    .insert(payload)
    .select("id")
    .single();
  if (error || !data) {
    return {
      ok: false,
      message: error
        ? mapAdminDbError(error, "Unable to create variant.")
        : "Unable to create variant.",
    };
  }

  revalidatePath(`/admin/products/${parsed.data.productId}`);
  revalidatePath("/admin/inventory");
  revalidatePath("/shop");
  return { ok: true, message: "Variant created.", data: { id: (data as { id: string }).id } };
}

export async function toggleVariantStatusAction(
  variantId: string,
  productId: string,
  isActive: boolean
): Promise<AdminActionResult> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  if (!UUID_REGEX.test(variantId) || !UUID_REGEX.test(productId)) {
    return { ok: false, message: "Invalid variant or product ID." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_variants")
    .update({ is_active: isActive })
    .eq("id", variantId)
    .eq("product_id", productId)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, message: mapAdminDbError(error, "Unable to update variant.") };
  }
  if (!data) {
    return { ok: false, message: "Variant not found." };
  }

  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/admin/inventory");
  revalidatePath("/shop");
  return { ok: true, message: isActive ? "Variant activated." : "Variant deactivated." };
}

export async function adjustInventoryAction(rawInput: unknown): Promise<AdminActionResult> {
  let adminUserId: string;
  try {
    const ctx = await assertAdminAccess();
    adminUserId = ctx.user.id;
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminInventoryAdjustmentSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid stock adjustment." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("inventory_movements").insert({
    variant_id: parsed.data.variantId,
    movement_type: parsed.data.movementType,
    quantity_delta: parsed.data.quantityDelta,
    reference_type: "manual",
    actor_user_id: adminUserId,
    note: parsed.data.note,
  });

  if (error) {
    return { ok: false, message: mapAdminDbError(error, "Unable to record inventory movement.") };
  }

  revalidatePath("/admin/inventory");
  revalidatePath("/admin");
  revalidatePath("/shop");
  return { ok: true, message: "Inventory movement recorded." };
}

export async function createAdminOrderAction(
  rawInput: unknown
): Promise<AdminActionResult<AdminCreatedOrderResult>> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminCreateOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message || "Invalid order data.",
    };
  }

  const supabase = await createClient();
  const rpcItems = parsed.data.items.map((item) => ({
    variant_id: item.variantId,
    quantity: item.quantity,
    unit_price_minor: item.unitPriceMinor,
  }));

  const { data, error } = await supabase.rpc("admin_create_order", {
    p_customer_name: parsed.data.customerName,
    p_customer_phone: parsed.data.customerPhone,
    p_items: rpcItems,
    p_customer_email: parsed.data.customerEmail,
    p_user_id: parsed.data.userId,
    p_currency_code: parsed.data.currencyCode,
    p_shipping_method_id: parsed.data.shippingMethodId,
    p_shipping_minor: parsed.data.shippingMinor,
    p_shipping_address: parsed.data.shippingAddress,
    p_coupon_code: parsed.data.couponCode,
    p_manual_payment_note: parsed.data.manualPaymentNote,
    p_admin_notes: parsed.data.adminNotes,
    p_inquiry_id: parsed.data.inquiryId,
  });

  if (error) {
    return {
      ok: false,
      message: mapAdminDbError(error, "Unable to create order."),
    };
  }

  const row = data as {
    order_id?: string;
    order_number?: string;
    status?: "pending";
    currency_code?: string;
    subtotal_minor?: number;
    discount_minor?: number;
    shipping_minor?: number;
    total_minor?: number;
    inquiry_converted?: boolean;
  } | null;

  if (!row?.order_id || !row.order_number) {
    return { ok: false, message: "Order creation did not return a valid order reference." };
  }

  revalidatePath("/admin/orders");
  revalidatePath("/admin/inquiries");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Pending order ${row.order_number} created.${row.inquiry_converted ? " Inquiry marked as converted." : ""}`,
    data: {
      orderId: row.order_id,
      orderNumber: row.order_number,
      status: row.status ?? "pending",
      currencyCode: row.currency_code ?? "TND",
      subtotalMinor: row.subtotal_minor ?? 0,
      discountMinor: row.discount_minor ?? 0,
      shippingMinor: row.shipping_minor ?? 0,
      totalMinor: row.total_minor ?? 0,
      inquiryConverted: Boolean(row.inquiry_converted),
    },
  };
}

export async function transitionOrderStatusAction(rawInput: unknown): Promise<AdminActionResult> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminOrderStatusTransitionSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid order transition." };
  }

  const supabase = await createClient();
  const { orderId, action, reason } = parsed.data;

  if (action === "confirm") {
    const { error } = await supabase.rpc("confirm_order", { p_order_id: orderId });
    if (error) {
      return { ok: false, message: mapAdminDbError(error, "Unable to confirm order.") };
    }
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin/inventory");
    revalidatePath("/admin");
    return { ok: true, message: "Order confirmed and stock deducted." };
  }

  if (action === "cancel") {
    const trimmed = (reason ?? "").trim();
    if (trimmed.length < 3 || trimmed.length > 500) {
      return { ok: false, message: "Cancellation requires a reason (3–500 characters)." };
    }
    const { error } = await supabase.rpc("cancel_order", {
      p_order_id: orderId,
      p_reason: trimmed,
      p_restore_coupon: parsed.data.restoreCoupon,
    });
    if (error) {
      return { ok: false, message: mapAdminDbError(error, "Unable to cancel order.") };
    }
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/coupons");
    revalidatePath("/admin");
    return {
      ok: true,
      message: parsed.data.restoreCoupon
        ? "Order cancelled and coupon usage restored (if applicable)."
        : "Order cancelled.",
    };
  }

  if (action === "ship") {
    const { data, error } = await supabase
      .from("orders")
      .update({ status: "shipped" })
      .eq("id", orderId)
      .eq("status", "confirmed")
      .select("id")
      .maybeSingle();
    if (error) {
      return { ok: false, message: error.message };
    }
    if (!data) {
      return { ok: false, message: "Order must be confirmed before marking as shipped." };
    }
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    return { ok: true, message: "Order marked as shipped." };
  }

  const { data, error } = await supabase
    .from("orders")
    .update({ status: "delivered" })
    .eq("id", orderId)
    .eq("status", "shipped")
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, message: error.message };
  }
  if (!data) {
    return { ok: false, message: "Order must be shipped before marking as delivered." };
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true, message: "Order marked as delivered." };
}

export async function saveCouponAction(
  rawInput: unknown
): Promise<AdminActionResult<{ id: string }>> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminCouponSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid coupon data." };
  }

  const supabase = await createClient();
  // Explicitly omit uses_count to respect column-level UPDATE grant in 12_grants.sql
  const payload = {
    code: parsed.data.code,
    discount_type: parsed.data.discountType,
    discount_value: parsed.data.discountValue,
    currency_code: parsed.data.currencyCode,
    min_order_minor: parsed.data.minOrderMinor,
    max_uses: parsed.data.maxUses,
    starts_at: parsed.data.startsAt,
    ends_at: parsed.data.endsAt,
    is_active: parsed.data.isActive,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from("coupons")
      .update(payload)
      .eq("id", parsed.data.id)
      .select("id")
      .maybeSingle();
    if (error) {
      return { ok: false, message: mapAdminDbError(error, "Unable to update coupon.") };
    }
    if (!data) {
      return { ok: false, message: "Coupon not found." };
    }
    revalidatePath("/admin/coupons");
    revalidatePath("/admin");
    return { ok: true, message: "Coupon updated.", data: { id: parsed.data.id } };
  }

  const { data, error } = await supabase.from("coupons").insert(payload).select("id").single();
  if (error || !data) {
    return {
      ok: false,
      message: error
        ? mapAdminDbError(error, "Unable to create coupon.")
        : "Unable to create coupon.",
    };
  }

  revalidatePath("/admin/coupons");
  revalidatePath("/admin");
  return { ok: true, message: "Coupon created.", data: { id: (data as { id: string }).id } };
}

export async function toggleCouponStatusAction(
  couponId: string,
  isActive: boolean
): Promise<AdminActionResult> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  if (!UUID_REGEX.test(couponId)) {
    return { ok: false, message: "Invalid coupon ID." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("coupons")
    .update({ is_active: isActive })
    .eq("id", couponId)
    .select("id")
    .maybeSingle();
  if (error) {
    return { ok: false, message: mapAdminDbError(error, "Unable to update coupon.") };
  }
  if (!data) {
    return { ok: false, message: "Coupon not found." };
  }

  revalidatePath("/admin/coupons");
  revalidatePath("/admin");
  return { ok: true, message: isActive ? "Coupon activated." : "Coupon deactivated." };
}

export async function saveStoreSettingsAction(rawInput: unknown): Promise<AdminActionResult> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminStoreSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid store settings." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("store_settings").upsert(
    {
      id: 1,
      whatsapp_number: parsed.data.whatsappNumber,
      whatsapp_enabled: parsed.data.whatsappEnabled,
    },
    { onConflict: "id" }
  );

  if (error) {
    return { ok: false, message: mapAdminDbError(error, "Unable to save store settings.") };
  }

  revalidatePath("/admin/settings");
  revalidatePath("/shop");
  return { ok: true, message: "Store settings saved." };
}

export async function createInquiryAction(
  rawInput: unknown
): Promise<AdminActionResult<{ id: string }>> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminInquiryCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid inquiry data." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inquiries")
    .insert({
      customer_name: parsed.data.customerName,
      contact_phone: parsed.data.contactPhone,
      product_name_snapshot: parsed.data.productNameSnapshot,
      sku_snapshot: parsed.data.skuSnapshot,
      requested_quantity: parsed.data.requestedQuantity,
      message_text: parsed.data.messageText,
      status: "new",
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      message: error
        ? mapAdminDbError(error, "Unable to create inquiry.")
        : "Unable to create inquiry.",
    };
  }

  revalidatePath("/admin/inquiries");
  return { ok: true, message: "Inquiry logged.", data: { id: (data as { id: string }).id } };
}

export async function updateInquiryAction(rawInput: unknown): Promise<AdminActionResult> {
  try {
    await assertAdminAccess();
  } catch (err) {
    return handleAuthError(err);
  }

  const parsed = adminInquiryUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message || "Invalid inquiry update." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("inquiries")
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.adminNotes,
    })
    .eq("id", parsed.data.inquiryId)
    .select("id")
    .maybeSingle();

  if (error) {
    return { ok: false, message: mapAdminDbError(error, "Unable to update inquiry.") };
  }
  if (!data) {
    return { ok: false, message: "Inquiry not found." };
  }

  revalidatePath("/admin/inquiries");
  return { ok: true, message: "Inquiry updated." };
}
