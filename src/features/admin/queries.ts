import "server-only";

import { createClient } from "@/lib/supabase/server";
import { assertAdminAccess } from "@/lib/security/permissions";
import type {
  AdminCategoryRow,
  AdminCouponRow,
  AdminCustomerRow,
  AdminDashboardSummary,
  AdminInquiryRow,
  AdminInventoryMovementRow,
  AdminInventoryRow,
  AdminOrderCreateCouponOption,
  AdminOrderCreateCustomerOption,
  AdminOrderCreateFormOptions,
  AdminOrderCreateInquiryOption,
  AdminOrderCreateShippingOption,
  AdminOrderCreateVariantOption,
  AdminOrderDetail,
  AdminOrderSummary,
  AdminProductRow,
  AdminStoreSettings,
  AdminVariantRow,
  InquiryStatus,
} from "@/features/admin/types";
import type { OrderStatus } from "@/features/orders/types";

const PAGE_SIZE = 10;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeSearchTerm(raw?: string): string | null {
  if (!raw) return null;
  // Strip PostgREST .or() syntax delimiters and LIKE wildcards
  const cleaned = raw.replace(/[,()*%\\_]/g, " ").trim();
  return cleaned.length > 0 ? cleaned : null;
}

function isSchemaUnavailable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("Could not find the table"))
  );
}

export async function getAdminDashboardSummary(): Promise<{
  summary: AdminDashboardSummary | null;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();

  try {
    const [productsRes, categoriesRes, ordersRes, inventoryRes, couponsRes, recentRes] =
      await Promise.all([
        supabase.from("products").select("id, status").is("deleted_at", null),
        supabase.from("categories").select("id", { count: "exact", head: true }),
        supabase.from("orders").select("id, status"),
        supabase
          .from("inventory_items")
          .select("available_quantity, low_stock_threshold, track_inventory"),
        supabase.from("coupons").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase
          .from("orders")
          .select(
            "id, order_number, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor, placed_at"
          )
          .order("placed_at", { ascending: false })
          .limit(5),
      ]);

    const anyError =
      productsRes.error ||
      categoriesRes.error ||
      ordersRes.error ||
      inventoryRes.error ||
      couponsRes.error ||
      recentRes.error;

    if (anyError) {
      if (isSchemaUnavailable(anyError)) {
        return { summary: null, unavailable: true };
      }
      throw new Error(anyError.message);
    }

    const products = (productsRes.data ?? []) as { id: string; status: string }[];
    const orders = (ordersRes.data ?? []) as { id: string; status: OrderStatus }[];
    const inventory = (inventoryRes.data ?? []) as {
      available_quantity: number;
      low_stock_threshold: number;
      track_inventory: boolean;
    }[];

    let lowStockCount = 0;
    let outOfStockCount = 0;
    for (const item of inventory) {
      if (!item.track_inventory) continue;
      if (item.available_quantity <= 0) {
        outOfStockCount += 1;
      } else if (item.available_quantity <= item.low_stock_threshold) {
        lowStockCount += 1;
      }
    }

    const recentOrders: AdminOrderSummary[] = (
      (recentRes.data ?? []) as Array<{
        id: string;
        order_number: string;
        customer_name: string;
        customer_phone: string;
        status: OrderStatus;
        currency_code: string;
        subtotal_minor: number;
        discount_minor: number;
        shipping_minor: number;
        total_minor: number;
        placed_at: string;
      }>
    ).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      status: o.status,
      currencyCode: o.currency_code,
      subtotalMinor: o.subtotal_minor,
      discountMinor: o.discount_minor,
      shippingMinor: o.shipping_minor,
      totalMinor: o.total_minor,
      placedAt: o.placed_at,
    }));

    return {
      summary: {
        totalProducts: products.length,
        activeProducts: products.filter((p) => p.status === "active").length,
        totalCategories: categoriesRes.count ?? 0,
        totalOrders: orders.length,
        pendingOrders: orders.filter((o) => o.status === "pending").length,
        confirmedOrders: orders.filter((o) => o.status === "confirmed").length,
        lowStockCount,
        outOfStockCount,
        activeCoupons: couponsRes.count ?? 0,
        recentOrders,
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message.includes("Could not find the table")) {
      return { summary: null, unavailable: true };
    }
    throw err;
  }
}

export async function getAdminCategories(params?: { q?: string; page?: number }): Promise<{
  categories: AdminCategoryRow[];
  total: number;
  page: number;
  totalPages: number;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();
  const page = Math.max(1, params?.page ?? 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("categories")
    .select("id, name, slug, description, is_active, sort_order, created_at", { count: "exact" })
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true })
    .range(from, to);

  const safeQ = sanitizeSearchTerm(params?.q);
  if (safeQ) {
    query = query.or(`name.ilike.%${safeQ}%,slug.ilike.%${safeQ}%`);
  }

  const { data, error, count } = await query;
  if (error) {
    if (isSchemaUnavailable(error)) {
      return { categories: [], total: 0, page, totalPages: 1, unavailable: true };
    }
    throw new Error(error.message);
  }

  const total = count ?? 0;
  return {
    categories: (
      (data ?? []) as Array<{
        id: string;
        name: string;
        slug: string;
        description: string | null;
        is_active: boolean;
        sort_order: number;
        created_at: string;
      }>
    ).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      isActive: c.is_active,
      sortOrder: c.sort_order,
      createdAt: c.created_at,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getAdminAllCategories(): Promise<{
  categories: AdminCategoryRow[];
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, description, is_active, sort_order, created_at")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    if (isSchemaUnavailable(error)) {
      return { categories: [], unavailable: true };
    }
    throw new Error(error.message);
  }

  return {
    categories: (
      (data ?? []) as Array<{
        id: string;
        name: string;
        slug: string;
        description: string | null;
        is_active: boolean;
        sort_order: number;
        created_at: string;
      }>
    ).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      isActive: c.is_active,
      sortOrder: c.sort_order,
      createdAt: c.created_at,
    })),
  };
}

export async function getAdminProducts(params?: {
  q?: string;
  status?: string;
  page?: number;
}): Promise<{
  products: AdminProductRow[];
  total: number;
  page: number;
  totalPages: number;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();
  const page = Math.max(1, params?.page ?? 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("products")
    .select(
      "id, name, slug, description, product_type, status, created_at, updated_at, product_categories(category_id)",
      { count: "exact" }
    )
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .range(from, to);

  const safeQ = sanitizeSearchTerm(params?.q);
  if (safeQ) {
    query = query.or(`name.ilike.%${safeQ}%,slug.ilike.%${safeQ}%`);
  }
  if (params?.status && ["draft", "active", "archived"].includes(params.status)) {
    query = query.eq("status", params.status);
  }

  const { data, error, count } = await query;
  if (error) {
    if (isSchemaUnavailable(error)) {
      return { products: [], total: 0, page, totalPages: 1, unavailable: true };
    }
    throw new Error(error.message);
  }

  const productRows = (data ?? []) as Array<{
    id: string;
    name: string;
    slug: string;
    description: string | null;
    product_type: "physical" | "digital";
    status: "draft" | "active" | "archived";
    created_at: string;
    updated_at: string;
    product_categories?: { category_id: string }[];
  }>;

  const pricingMap = new Map<string, { base_price_minor: number; currency_code: string }>();
  const productIds = productRows.map((p) => p.id);
  if (productIds.length > 0) {
    const { data: pricingRows } = await supabase
      .from("admin_product_pricing")
      .select("product_id, base_price_minor, currency_code")
      .in("product_id", productIds);
    for (const row of (pricingRows ?? []) as Array<{
      product_id: string;
      base_price_minor: number;
      currency_code: string;
    }>) {
      pricingMap.set(row.product_id, {
        base_price_minor: row.base_price_minor,
        currency_code: row.currency_code,
      });
    }
  }

  const total = count ?? 0;
  return {
    products: productRows.map((p) => {
      const pricing = pricingMap.get(p.id);
      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        productType: p.product_type,
        status: p.status,
        currencyCode: pricing?.currency_code ?? "TND",
        basePriceMinor: pricing?.base_price_minor ?? 0,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
        categoryIds: (p.product_categories ?? []).map((pc) => pc.category_id),
      };
    }),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getAdminProductById(productId: string): Promise<{
  product: AdminProductRow | null;
  variants: AdminVariantRow[];
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  if (!UUID_REGEX.test(productId)) {
    return { product: null, variants: [] };
  }

  const supabase = await createClient();
  const [productRes, productPricingRes, variantsRes, variantPricingRes] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, slug, description, product_type, status, created_at, updated_at, product_categories(category_id)"
      )
      .eq("id", productId)
      .is("deleted_at", null)
      .maybeSingle(),
    supabase
      .from("admin_product_pricing")
      .select("base_price_minor, currency_code")
      .eq("product_id", productId)
      .maybeSingle(),
    supabase
      .from("product_variants")
      .select(
        "id, product_id, sku, title, options, is_active, requires_shipping, weight_grams, inventory_items(available_quantity, low_stock_threshold, track_inventory)"
      )
      .eq("product_id", productId)
      .is("deleted_at", null)
      .order("created_at", { ascending: true }),
    supabase
      .from("admin_variant_pricing")
      .select("variant_id, price_minor, currency_code")
      .eq("product_id", productId),
  ]);

  if (productRes.error || variantsRes.error) {
    const err = productRes.error || variantsRes.error;
    if (isSchemaUnavailable(err)) {
      return { product: null, variants: [], unavailable: true };
    }
    throw new Error(err!.message);
  }

  if (!productRes.data) {
    return { product: null, variants: [] };
  }

  const p = productRes.data as unknown as {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    product_type: "physical" | "digital";
    status: "draft" | "active" | "archived";
    created_at: string;
    updated_at: string;
    product_categories?: { category_id: string }[];
  };
  const prodPricing = productPricingRes.data as {
    base_price_minor: number;
    currency_code: string;
  } | null;

  const variantPriceMap = new Map<string, { price_minor: number; currency_code: string }>();
  for (const vp of (variantPricingRes.data ?? []) as Array<{
    variant_id: string;
    price_minor: number;
    currency_code: string;
  }>) {
    variantPriceMap.set(vp.variant_id, {
      price_minor: vp.price_minor,
      currency_code: vp.currency_code,
    });
  }

  const variants: AdminVariantRow[] = (
    (variantsRes.data ?? []) as unknown as Array<{
      id: string;
      product_id: string;
      sku: string;
      title: string;
      options: Record<string, string>;
      is_active: boolean;
      requires_shipping: boolean;
      weight_grams: number | null;
      inventory_items?:
        | { available_quantity: number; low_stock_threshold: number; track_inventory: boolean }
        | { available_quantity: number; low_stock_threshold: number; track_inventory: boolean }[]
        | null;
    }>
  ).map((v) => {
    const inv = Array.isArray(v.inventory_items) ? v.inventory_items[0] : v.inventory_items;
    const vp = variantPriceMap.get(v.id);
    return {
      id: v.id,
      productId: v.product_id,
      sku: v.sku,
      title: v.title,
      options: v.options ?? {},
      priceMinor: vp?.price_minor ?? 0,
      currencyCode: vp?.currency_code ?? prodPricing?.currency_code ?? "TND",
      isActive: v.is_active,
      requiresShipping: v.requires_shipping,
      weightGrams: v.weight_grams,
      availableQuantity: inv?.available_quantity ?? null,
      lowStockThreshold: inv?.low_stock_threshold ?? null,
      trackInventory: inv?.track_inventory ?? null,
    };
  });

  return {
    product: {
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      productType: p.product_type,
      status: p.status,
      currencyCode: prodPricing?.currency_code ?? "TND",
      basePriceMinor: prodPricing?.base_price_minor ?? 0,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      categoryIds: (p.product_categories ?? []).map((pc) => pc.category_id),
    },
    variants,
  };
}

export async function getAdminInventory(params?: {
  q?: string;
  stock?: string;
  page?: number;
}): Promise<{
  items: AdminInventoryRow[];
  movements: AdminInventoryMovementRow[];
  total: number;
  page: number;
  totalPages: number;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();
  const page = Math.max(1, params?.page ?? 1);

  const [itemsRes, movementsRes] = await Promise.all([
    supabase
      .from("inventory_items")
      .select(
        "variant_id, available_quantity, low_stock_threshold, track_inventory, updated_at, product_variants!inner(id, product_id, sku, title, is_active, deleted_at, products!inner(name, status, deleted_at))"
      )
      .order("available_quantity", { ascending: true }),
    supabase
      .from("inventory_movements")
      .select(
        "id, variant_id, movement_type, quantity_delta, note, created_at, product_variants(sku)"
      )
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  if (itemsRes.error || movementsRes.error) {
    const err = itemsRes.error || movementsRes.error;
    if (isSchemaUnavailable(err)) {
      return { items: [], movements: [], total: 0, page, totalPages: 1, unavailable: true };
    }
    throw new Error(err!.message);
  }

  let mapped: AdminInventoryRow[] = (
    (itemsRes.data ?? []) as unknown as Array<{
      variant_id: string;
      available_quantity: number;
      low_stock_threshold: number;
      track_inventory: boolean;
      updated_at: string;
      product_variants: {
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
        };
      };
    }>
  )
    .filter((row) => !row.product_variants.deleted_at && !row.product_variants.products.deleted_at)
    .map((row) => ({
      variantId: row.variant_id,
      productId: row.product_variants.product_id,
      productName: row.product_variants.products.name,
      productStatus: row.product_variants.products.status,
      sku: row.product_variants.sku,
      variantTitle: row.product_variants.title,
      isActive: row.product_variants.is_active,
      availableQuantity: row.available_quantity,
      lowStockThreshold: row.low_stock_threshold,
      trackInventory: row.track_inventory,
      updatedAt: row.updated_at,
    }));

  if (params?.q) {
    const needle = params.q.toLowerCase();
    mapped = mapped.filter(
      (i) =>
        i.sku.toLowerCase().includes(needle) ||
        i.productName.toLowerCase().includes(needle) ||
        i.variantTitle.toLowerCase().includes(needle)
    );
  }
  if (params?.stock === "out_of_stock") {
    mapped = mapped.filter((i) => i.trackInventory && i.availableQuantity <= 0);
  } else if (params?.stock === "low_stock") {
    mapped = mapped.filter(
      (i) =>
        i.trackInventory && i.availableQuantity > 0 && i.availableQuantity <= i.lowStockThreshold
    );
  }

  const total = mapped.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const paged = mapped.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const movements: AdminInventoryMovementRow[] = (
    (movementsRes.data ?? []) as unknown as Array<{
      id: string;
      variant_id: string;
      movement_type: "restock" | "order_deduction" | "order_restock" | "adjustment";
      quantity_delta: number;
      note: string | null;
      created_at: string;
      product_variants?: { sku: string } | null;
    }>
  ).map((m) => ({
    id: m.id,
    variantId: m.variant_id,
    sku: m.product_variants?.sku ?? m.variant_id,
    movementType: m.movement_type,
    quantityDelta: m.quantity_delta,
    note: m.note,
    createdAt: m.created_at,
  }));

  return { items: paged, movements, total, page, totalPages };
}

export async function getAdminOrders(params?: {
  q?: string;
  status?: string;
  page?: number;
}): Promise<{
  orders: AdminOrderSummary[];
  total: number;
  page: number;
  totalPages: number;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();
  const page = Math.max(1, params?.page ?? 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, customer_phone, status, currency_code, subtotal_minor, discount_minor, shipping_minor, total_minor, placed_at",
      { count: "exact" }
    )
    .order("placed_at", { ascending: false })
    .range(from, to);

  const safeQ = sanitizeSearchTerm(params?.q);
  if (safeQ) {
    query = query.or(
      `order_number.ilike.%${safeQ}%,customer_name.ilike.%${safeQ}%,customer_phone.ilike.%${safeQ}%`
    );
  }
  if (
    params?.status &&
    ["pending", "confirmed", "shipped", "delivered", "cancelled"].includes(params.status)
  ) {
    query = query.eq("status", params.status);
  }

  const { data, error, count } = await query;
  if (error) {
    if (isSchemaUnavailable(error)) {
      return { orders: [], total: 0, page, totalPages: 1, unavailable: true };
    }
    throw new Error(error.message);
  }

  const total = count ?? 0;
  return {
    orders: (
      (data ?? []) as Array<{
        id: string;
        order_number: string;
        customer_name: string;
        customer_phone: string;
        status: OrderStatus;
        currency_code: string;
        subtotal_minor: number;
        discount_minor: number;
        shipping_minor: number;
        total_minor: number;
        placed_at: string;
      }>
    ).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      status: o.status,
      currencyCode: o.currency_code,
      subtotalMinor: o.subtotal_minor,
      discountMinor: o.discount_minor,
      shippingMinor: o.shipping_minor,
      totalMinor: o.total_minor,
      placedAt: o.placed_at,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getAdminOrderById(orderId: string): Promise<{
  order: AdminOrderDetail | null;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  if (!UUID_REGEX.test(orderId)) {
    return { order: null };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, user_id, customer_name, customer_phone, customer_email, status, currency_code,
      subtotal_minor, discount_minor, shipping_minor, total_minor, shipping_method_name_snapshot,
      shipping_address_snapshot, coupon_code_snapshot, admin_notes, confirmed_at, cancelled_at,
      cancel_reason, placed_at,
      order_items (
        id, sku_snapshot, product_name_snapshot, variant_title_snapshot, product_type_snapshot,
        unit_price_minor, quantity, line_total_minor
      )
    `
    )
    .eq("id", orderId)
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

  const row = data as unknown as {
    id: string;
    order_number: string;
    user_id: string | null;
    customer_name: string;
    customer_phone: string;
    customer_email: string | null;
    status: OrderStatus;
    currency_code: string;
    subtotal_minor: number;
    discount_minor: number;
    shipping_minor: number;
    total_minor: number;
    shipping_method_name_snapshot: string | null;
    shipping_address_snapshot: Record<string, unknown> | null;
    coupon_code_snapshot: string | null;
    admin_notes: string | null;
    confirmed_at: string | null;
    cancelled_at: string | null;
    cancel_reason: string | null;
    placed_at: string;
    order_items?: Array<{
      id: string;
      sku_snapshot: string;
      product_name_snapshot: string;
      variant_title_snapshot: string;
      product_type_snapshot: "physical" | "digital";
      unit_price_minor: number;
      quantity: number;
      line_total_minor: number;
    }>;
  };

  return {
    order: {
      id: row.id,
      orderNumber: row.order_number,
      userId: row.user_id,
      customerName: row.customer_name,
      customerPhone: row.customer_phone,
      customerEmail: row.customer_email,
      status: row.status,
      currencyCode: row.currency_code,
      subtotalMinor: row.subtotal_minor,
      discountMinor: row.discount_minor,
      shippingMinor: row.shipping_minor,
      totalMinor: row.total_minor,
      shippingMethodNameSnapshot: row.shipping_method_name_snapshot,
      shippingAddressSnapshot: row.shipping_address_snapshot,
      couponCodeSnapshot: row.coupon_code_snapshot,
      adminNotes: row.admin_notes,
      confirmedAt: row.confirmed_at,
      cancelledAt: row.cancelled_at,
      cancelReason: row.cancel_reason,
      placedAt: row.placed_at,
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
    },
  };
}

export async function getAdminCoupons(params?: { q?: string; page?: number }): Promise<{
  coupons: AdminCouponRow[];
  total: number;
  page: number;
  totalPages: number;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();
  const page = Math.max(1, params?.page ?? 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("coupons")
    .select(
      "id, code, discount_type, discount_value, currency_code, min_order_minor, max_uses, uses_count, starts_at, ends_at, is_active, created_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  const safeQ = sanitizeSearchTerm(params?.q);
  if (safeQ) {
    query = query.ilike("code", `%${safeQ}%`);
  }

  const { data, error, count } = await query;
  if (error) {
    if (isSchemaUnavailable(error)) {
      return { coupons: [], total: 0, page, totalPages: 1, unavailable: true };
    }
    throw new Error(error.message);
  }

  const total = count ?? 0;
  return {
    coupons: (
      (data ?? []) as Array<{
        id: string;
        code: string;
        discount_type: "percentage" | "fixed_amount";
        discount_value: number;
        currency_code: string | null;
        min_order_minor: number;
        max_uses: number | null;
        uses_count: number;
        starts_at: string | null;
        ends_at: string | null;
        is_active: boolean;
        created_at: string;
      }>
    ).map((c) => ({
      id: c.id,
      code: c.code,
      discountType: c.discount_type,
      discountValue: c.discount_value,
      currencyCode: c.currency_code,
      minOrderMinor: c.min_order_minor,
      maxUses: c.max_uses,
      usesCount: c.uses_count,
      startsAt: c.starts_at,
      endsAt: c.ends_at,
      isActive: c.is_active,
      createdAt: c.created_at,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getAdminCustomers(params?: { q?: string; page?: number }): Promise<{
  customers: AdminCustomerRow[];
  total: number;
  page: number;
  totalPages: number;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();
  const page = Math.max(1, params?.page ?? 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("profiles")
    .select("id, email, full_name, phone, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  const safeQ = sanitizeSearchTerm(params?.q);
  if (safeQ) {
    query = query.or(`email.ilike.%${safeQ}%,full_name.ilike.%${safeQ}%`);
  }

  const { data, error, count } = await query;
  if (error) {
    if (isSchemaUnavailable(error)) {
      return { customers: [], total: 0, page, totalPages: 1, unavailable: true };
    }
    throw new Error(error.message);
  }

  const total = count ?? 0;
  return {
    customers: (
      (data ?? []) as Array<{
        id: string;
        email: string;
        full_name: string | null;
        phone: string | null;
        created_at: string;
      }>
    ).map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.full_name,
      phone: u.phone,
      createdAt: u.created_at,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getAdminAnalytics(): Promise<{
  statusCounts: Record<OrderStatus, number>;
  revenueByCurrency: Record<string, number>;
  totalOrders: number;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("orders")
    .select("status, currency_code, total_minor");

  if (error) {
    if (isSchemaUnavailable(error)) {
      return {
        statusCounts: { pending: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 },
        revenueByCurrency: {},
        totalOrders: 0,
        unavailable: true,
      };
    }
    throw new Error(error.message);
  }

  const statusCounts: Record<OrderStatus, number> = {
    pending: 0,
    confirmed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };
  const revenueByCurrency: Record<string, number> = {};

  for (const row of (data ?? []) as {
    status: OrderStatus;
    currency_code: string;
    total_minor: number;
  }[]) {
    statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1;
    if (row.status !== "cancelled") {
      revenueByCurrency[row.currency_code] =
        (revenueByCurrency[row.currency_code] ?? 0) + row.total_minor;
    }
  }

  return {
    statusCounts,
    revenueByCurrency,
    totalOrders: (data ?? []).length,
  };
}

export async function getAdminInquiries(params?: {
  q?: string;
  status?: string;
  page?: number;
}): Promise<{
  inquiries: AdminInquiryRow[];
  total: number;
  page: number;
  totalPages: number;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();
  const page = Math.max(1, params?.page ?? 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("inquiries")
    .select(
      "id, inquiry_number, customer_name, contact_phone, contact_email, sku_snapshot, product_name_snapshot, variant_title_snapshot, requested_quantity, message_text, status, admin_notes, created_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  const safeQ = sanitizeSearchTerm(params?.q);
  if (safeQ) {
    query = query.or(
      `inquiry_number.ilike.%${safeQ}%,customer_name.ilike.%${safeQ}%,contact_phone.ilike.%${safeQ}%,sku_snapshot.ilike.%${safeQ}%`
    );
  }
  if (
    params?.status &&
    ["new", "contacted", "negotiating", "converted", "closed"].includes(params.status)
  ) {
    query = query.eq("status", params.status);
  }

  const { data, error, count } = await query;
  if (error) {
    if (isSchemaUnavailable(error)) {
      return { inquiries: [], total: 0, page, totalPages: 1, unavailable: true };
    }
    throw new Error(error.message);
  }

  const total = count ?? 0;
  return {
    inquiries: (
      (data ?? []) as Array<{
        id: string;
        inquiry_number: string;
        customer_name: string | null;
        contact_phone: string | null;
        contact_email: string | null;
        sku_snapshot: string | null;
        product_name_snapshot: string | null;
        variant_title_snapshot: string | null;
        requested_quantity: number;
        message_text: string | null;
        status: InquiryStatus;
        admin_notes: string | null;
        created_at: string;
      }>
    ).map((r) => ({
      id: r.id,
      inquiryNumber: r.inquiry_number,
      customerName: r.customer_name,
      contactPhone: r.contact_phone,
      contactEmail: r.contact_email,
      skuSnapshot: r.sku_snapshot,
      productNameSnapshot: r.product_name_snapshot,
      variantTitleSnapshot: r.variant_title_snapshot,
      requestedQuantity: r.requested_quantity,
      messageText: r.message_text,
      status: r.status,
      adminNotes: r.admin_notes,
      createdAt: r.created_at,
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getAdminStoreSettings(): Promise<{
  settings: AdminStoreSettings;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("store_settings")
    .select("whatsapp_number, whatsapp_enabled, default_currency")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    if (isSchemaUnavailable(error)) {
      return {
        settings: { whatsappNumber: null, whatsappEnabled: true, defaultCurrency: "TND" },
        unavailable: true,
      };
    }
    throw new Error(error.message);
  }

  const row = data as {
    whatsapp_number: string | null;
    whatsapp_enabled: boolean;
    default_currency: string;
  } | null;

  return {
    settings: {
      whatsappNumber: row?.whatsapp_number ?? null,
      whatsappEnabled: row?.whatsapp_enabled ?? true,
      defaultCurrency: row?.default_currency ?? "TND",
    },
  };
}

export async function getAdminOrderCreateOptions(): Promise<{
  options: AdminOrderCreateFormOptions;
  unavailable?: boolean;
}> {
  await assertAdminAccess();
  const supabase = await createClient();
  const [variantsRes, shippingRes, couponsRes, customersRes, inquiriesRes] = await Promise.all([
    supabase
      .from("product_variants")
      .select(
        "id, product_id, sku, title, is_active, deleted_at, products!inner(name, product_type, status, deleted_at)"
      )
      .eq("is_active", true)
      .is("deleted_at", null)
      .eq("products.status", "active")
      .is("products.deleted_at", null)
      .order("sku", { ascending: true })
      .limit(200),
    supabase
      .from("shipping_methods")
      .select("id, code, name, price_minor, currency_code")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("coupons")
      .select(
        "id, code, discount_type, discount_value, currency_code, min_order_minor, max_uses, uses_count, starts_at, ends_at, is_active"
      )
      .eq("is_active", true)
      .order("code", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, email, full_name, phone")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("inquiries")
      .select(
        "id, inquiry_number, customer_name, contact_phone, contact_email, sku_snapshot, product_name_snapshot, requested_quantity, status"
      )
      .in("status", ["new", "contacted", "negotiating"])
      .is("converted_order_id", null)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const variantRows = (variantsRes.data ?? []) as unknown as Array<{
    id: string;
    product_id: string;
    sku: string;
    title: string;
    products:
      | { name: string; product_type: "physical" | "digital" }
      | Array<{ name: string; product_type: "physical" | "digital" }>;
  }>;

  const variantIds = variantRows.map((v) => v.id);
  const pricingRes =
    !variantsRes.error && variantIds.length > 0
      ? await supabase
          .from("admin_variant_pricing")
          .select("variant_id, price_minor, currency_code")
          .in("variant_id", variantIds)
      : { data: [], error: null };

  const anyError =
    variantsRes.error ||
    pricingRes.error ||
    shippingRes.error ||
    couponsRes.error ||
    customersRes.error ||
    inquiriesRes.error;

  if (anyError) {
    if (isSchemaUnavailable(anyError)) {
      return {
        options: {
          variants: [],
          shippingMethods: [],
          coupons: [],
          customers: [],
          inquiries: [],
        },
        unavailable: true,
      };
    }
    throw new Error(anyError.message);
  }

  const pricingMap = new Map<string, { price_minor: number; currency_code: string }>();
  for (const row of (pricingRes.data ?? []) as Array<{
    variant_id: string;
    price_minor: number;
    currency_code: string;
  }>) {
    pricingMap.set(row.variant_id, {
      price_minor: row.price_minor,
      currency_code: row.currency_code,
    });
  }

  const variants: AdminOrderCreateVariantOption[] = variantRows.map((v) => {
    const product = Array.isArray(v.products) ? v.products[0] : v.products;
    const pricing = pricingMap.get(v.id);
    return {
      variantId: v.id,
      productId: v.product_id,
      productName: product?.name ?? "Product",
      sku: v.sku,
      variantTitle: v.title,
      productType: product?.product_type ?? "physical",
      referencePriceMinor: pricing?.price_minor ?? 0,
      currencyCode: pricing?.currency_code ?? "TND",
    };
  });

  const shippingMethods: AdminOrderCreateShippingOption[] = (
    (shippingRes.data ?? []) as Array<{
      id: string;
      code: string;
      name: string;
      price_minor: number;
      currency_code: string;
    }>
  ).map((s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    priceMinor: s.price_minor,
    currencyCode: s.currency_code,
  }));

  const coupons: AdminOrderCreateCouponOption[] = (
    (couponsRes.data ?? []) as Array<{
      id: string;
      code: string;
      discount_type: "percentage" | "fixed_amount";
      discount_value: number;
      currency_code: string | null;
      min_order_minor: number;
      max_uses: number | null;
      uses_count: number;
      starts_at: string | null;
      ends_at: string | null;
      is_active: boolean;
    }>
  ).map((c) => ({
    id: c.id,
    code: c.code,
    discountType: c.discount_type,
    discountValue: c.discount_value,
    currencyCode: c.currency_code,
    minOrderMinor: c.min_order_minor,
    maxUses: c.max_uses,
    usesCount: c.uses_count,
    startsAt: c.starts_at,
    endsAt: c.ends_at,
    isActive: c.is_active,
  }));

  const customers: AdminOrderCreateCustomerOption[] = (
    (customersRes.data ?? []) as Array<{
      id: string;
      email: string;
      full_name: string | null;
      phone: string | null;
    }>
  ).map((c) => ({
    id: c.id,
    email: c.email,
    fullName: c.full_name,
    phone: c.phone,
  }));

  const inquiries: AdminOrderCreateInquiryOption[] = (
    (inquiriesRes.data ?? []) as Array<{
      id: string;
      inquiry_number: string;
      customer_name: string | null;
      contact_phone: string | null;
      contact_email: string | null;
      sku_snapshot: string | null;
      product_name_snapshot: string | null;
      requested_quantity: number;
      status: InquiryStatus;
    }>
  ).map((r) => ({
    id: r.id,
    inquiryNumber: r.inquiry_number,
    customerName: r.customer_name,
    contactPhone: r.contact_phone,
    contactEmail: r.contact_email,
    skuSnapshot: r.sku_snapshot,
    productNameSnapshot: r.product_name_snapshot,
    requestedQuantity: r.requested_quantity,
    status: r.status,
  }));

  return {
    options: {
      variants,
      shippingMethods,
      coupons,
      customers,
      inquiries,
    },
  };
}
