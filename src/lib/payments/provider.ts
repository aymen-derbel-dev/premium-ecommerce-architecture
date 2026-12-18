import "server-only";

/**
 * Payment Provider Boundary (Not Integrated).
 *
 * Online payment processing is intentionally deferred until the following
 * merchant decisions are approved:
 * - Merchant country of registration
 * - Business currency
 * - Payment provider and merchant account
 * - Supported payment methods (card, cash-on-delivery, bank transfer, etc.)
 * - Settlement and refund requirements
 *
 * Never mark an order paid from a browser redirect or store card/CVV data.
 */
export interface PaymentIntentRequest {
  orderId: string;
  amountMinor: number;
  currencyCode: string;
}

export interface PaymentProviderAdapter {
  readonly providerId: string;
  readonly isConfigured: boolean;
  createPaymentSession(req: PaymentIntentRequest): Promise<{ redirectUrl: string }>;
}

export const unconfiguredPaymentAdapter: PaymentProviderAdapter = {
  providerId: "unconfigured",
  isConfigured: false,
  async createPaymentSession() {
    throw new Error("Payment provider is not configured yet.");
  },
};
