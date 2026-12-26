import type { OrderStatus } from "@/features/orders/types";

export interface AdminDashboardSummary {
  totalProducts: number;
  activeProducts: number;
  totalCategories: number;
  totalOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  lowStockCount: number;
  outOfStockCount: number;
  activeCoupons: number;
  recentOrders: AdminOrderSummary[];
}

export interface AdminCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  productType: "physical" | "digital";
  status: "draft" | "active" | "archived";
  currencyCode: string;
  basePriceMinor: number;
  createdAt: string;
  updatedAt: string;
  categoryIds: string[];
}

export interface AdminVariantRow {
  id: string;
  productId: string;
  sku: string;
  title: string;
  options: Record<string, string>;
  priceMinor: number;
  currencyCode: string;
  isActive: boolean;
  requiresShipping: boolean;
  weightGrams: number | null;
  availableQuantity: number | null;
  lowStockThreshold: number | null;
  trackInventory: boolean | null;
}

export interface AdminInventoryRow {
  variantId: string;
  productId: string;
  productName: string;
  productStatus: string;
  sku: string;
  variantTitle: string;
  isActive: boolean;
  availableQuantity: number;
  lowStockThreshold: number;
  trackInventory: boolean;
  updatedAt: string;
}

export interface AdminInventoryMovementRow {
  id: string;
  variantId: string;
  sku: string;
  movementType: "restock" | "order_deduction" | "order_restock" | "adjustment";
  quantityDelta: number;
  note: string | null;
  createdAt: string;
}

export interface AdminOrderSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  status: OrderStatus;
  currencyCode: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  totalMinor: number;
  placedAt: string;
}

export interface AdminOrderDetail extends AdminOrderSummary {
  userId: string | null;
  customerEmail: string | null;
  shippingMethodNameSnapshot: string | null;
  shippingAddressSnapshot: Record<string, unknown> | null;
  couponCodeSnapshot: string | null;
  adminNotes: string | null;
  confirmedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  items: {
    id: string;
    skuSnapshot: string;
    productNameSnapshot: string;
    variantTitleSnapshot: string;
    productTypeSnapshot: "physical" | "digital";
    unitPriceMinor: number;
    quantity: number;
    lineTotalMinor: number;
  }[];
}

export interface AdminCouponRow {
  id: string;
  code: string;
  discountType: "percentage" | "fixed_amount";
  discountValue: number;
  currencyCode: string | null;
  minOrderMinor: number;
  maxUses: number | null;
  usesCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AdminCustomerRow {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  createdAt: string;
}

export type InquiryStatus = "new" | "contacted" | "negotiating" | "converted" | "closed";

export interface AdminInquiryRow {
  id: string;
  inquiryNumber: string;
  customerName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  skuSnapshot: string | null;
  productNameSnapshot: string | null;
  variantTitleSnapshot: string | null;
  requestedQuantity: number;
  messageText: string | null;
  status: InquiryStatus;
  adminNotes: string | null;
  createdAt: string;
}

export interface AdminStoreSettings {
  whatsappNumber: string | null;
  whatsappEnabled: boolean;
  defaultCurrency: string;
}

export interface AdminOrderCreateVariantOption {
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  variantTitle: string;
  productType: "physical" | "digital";
  referencePriceMinor: number;
  currencyCode: string;
}

export interface AdminOrderCreateShippingOption {
  id: string;
  code: string;
  name: string;
  priceMinor: number;
  currencyCode: string;
}

export interface AdminOrderCreateCouponOption {
  id: string;
  code: string;
  discountType: "percentage" | "fixed_amount";
  discountValue: number;
  currencyCode: string | null;
  minOrderMinor: number;
  maxUses: number | null;
  usesCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface AdminOrderCreateCustomerOption {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
}

export interface AdminOrderCreateInquiryOption {
  id: string;
  inquiryNumber: string;
  customerName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  skuSnapshot: string | null;
  productNameSnapshot: string | null;
  requestedQuantity: number;
  status: InquiryStatus;
}

export interface AdminOrderCreateFormOptions {
  variants: AdminOrderCreateVariantOption[];
  shippingMethods: AdminOrderCreateShippingOption[];
  coupons: AdminOrderCreateCouponOption[];
  customers: AdminOrderCreateCustomerOption[];
  inquiries: AdminOrderCreateInquiryOption[];
}

export interface AdminCreatedOrderResult {
  orderId: string;
  orderNumber: string;
  status: "pending";
  currencyCode: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  totalMinor: number;
  inquiryConverted: boolean;
}

export interface AdminActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
}
