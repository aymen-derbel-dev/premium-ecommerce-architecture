export type OrderStatus = "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";

export interface CustomerOrderItem {
  id: string;
  skuSnapshot: string;
  productNameSnapshot: string;
  variantTitleSnapshot: string;
  productTypeSnapshot: "physical" | "digital";
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
}

export interface CustomerShipmentSummary {
  id: string;
  shippingMethodNameSnapshot: string;
  status: string;
  carrier: string | null;
  trackingNumber: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
}

export interface CustomerOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  currencyCode: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  totalMinor: number;
  placedAt: string;
}

export interface CustomerOrderDetail extends CustomerOrderSummary {
  shippingMethodNameSnapshot: string | null;
  shippingAddressSnapshot: Record<string, unknown> | null;
  items: CustomerOrderItem[];
  shipments: CustomerShipmentSummary[];
}
