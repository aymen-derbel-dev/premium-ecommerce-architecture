export interface CheckoutItemInput {
  variantId: string;
  quantity: number;
}

export interface ServerCheckoutQuote {
  items: {
    variantId: string;
    productId: string;
    productName: string;
    variantTitle: string;
    sku: string;
    unitPriceMinor: number;
    quantity: number;
    lineTotalMinor: number;
    currencyCode: string;
  }[];
  currencyCode: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  totalMinor: number;
  appliedCouponCode: string | null;
  shippingMethodName: string | null;
}

export interface CheckoutQuoteResult {
  ok: boolean;
  message?: string;
  quote?: ServerCheckoutQuote;
}

export interface PlaceOrderResult {
  ok: boolean;
  message: string;
  orderId?: string;
  orderNumber?: string;
  duplicate?: boolean;
}
