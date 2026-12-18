import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const mockCreateClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

import { getCheckoutQuoteAction, placeOrderAction } from "@/features/checkout/actions";
import { cancelOwnOrderAction } from "@/features/orders/actions";
import { unconfiguredPaymentAdapter } from "@/lib/payments/provider";

const VALID_VARIANT_ID = "11111111-1111-1111-1111-111111111111";
const VALID_ADDRESS_ID = "22222222-2222-2222-2222-222222222222";
const VALID_ORDER_ID = "33333333-3333-3333-3333-333333333333";

function makeQuoteSupabaseMock({
  user = { id: "cust-1" },
  variants = [
    {
      id: VALID_VARIANT_ID,
      product_id: "prod-1",
      sku: "SKU-0001",
      title: "Size S",
      price_minor: 20000,
      currency_code: "TND",
      is_active: true,
      deleted_at: null,
      products: { name: "Product 01", status: "active", deleted_at: null },
    },
  ],
  stock = [{ variant_id: VALID_VARIANT_ID, stock_status: "in_stock" }],
}: {
  user?: { id: string } | null;
  variants?: unknown[];
  stock?: unknown[];
}) {
  return {
    auth: {
      getUser: async () => ({ data: { user }, error: null }),
    },
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const m of ["select", "in", "eq", "order"]) {
        chain[m] = () => chain;
      }
      const data = table === "product_variants" ? variants : stock;
      chain.maybeSingle = async () => ({ data: null, error: null });
      chain.then = (resolve: (v: unknown) => void) =>
        Promise.resolve({ data, error: null }).then(resolve);
      return chain;
    },
  };
}

describe("checkout server validation & order placement", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated checkout quote and order placement attempts", async () => {
    mockCreateClient.mockResolvedValue(makeQuoteSupabaseMock({ user: null }));

    const quoteRes = await getCheckoutQuoteAction({
      items: [{ variantId: VALID_VARIANT_ID, quantity: 1 }],
    });
    expect(quoteRes.ok).toBe(false);
    expect(quoteRes.message).toBe("Authentication required.");

    const placeRes = await placeOrderAction({
      items: [{ variantId: VALID_VARIANT_ID, quantity: 1 }],
      shippingAddressId: VALID_ADDRESS_ID,
      idempotencyKey: "idem-key-12345678",
    });
    expect(placeRes.ok).toBe(false);
    expect(placeRes.message).toBe("Authentication required.");
  });

  it("rejects invalid variant IDs and out-of-range quantities via Zod before DB calls", async () => {
    const badVariant = await placeOrderAction({
      items: [{ variantId: "not-a-uuid", quantity: 1 }],
      shippingAddressId: VALID_ADDRESS_ID,
      idempotencyKey: "idem-key-12345678",
    });
    expect(badVariant.ok).toBe(false);

    const badQty = await placeOrderAction({
      items: [{ variantId: VALID_VARIANT_ID, quantity: 0 }],
      shippingAddressId: VALID_ADDRESS_ID,
      idempotencyKey: "idem-key-12345678",
    });
    expect(badQty.ok).toBe(false);
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("ignores any client-supplied prices and computes quote strictly from DB records", async () => {
    mockCreateClient.mockResolvedValue(makeQuoteSupabaseMock({}));

    const res = await getCheckoutQuoteAction({
      items: [
        {
          variantId: VALID_VARIANT_ID,
          quantity: 2,
          unitPriceMinor: 1, // tampered client field must be stripped/ignored
        },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.quote?.subtotalMinor).toBe(0);
    expect(res.quote?.totalMinor).toBe(0);
    expect(res.quote?.items[0]?.unitPriceMinor).toBe(0);
    expect(res.quote?.items[0]?.quantity).toBe(2);
  });

  it("rejects out-of-stock variants in getCheckoutQuoteAction", async () => {
    mockCreateClient.mockResolvedValue(
      makeQuoteSupabaseMock({
        stock: [{ variant_id: VALID_VARIANT_ID, stock_status: "out_of_stock" }],
      })
    );

    const res = await getCheckoutQuoteAction({
      items: [{ variantId: VALID_VARIANT_ID, quantity: 1 }],
    });
    expect(res.ok).toBe(false);
    expect(res.message).toContain("out of stock");
  });

  it("forwards only variantId/quantity/address/coupon/idempotencyKey to place_order RPC and handles duplicates & errors", async () => {
    const rpcMock = vi
      .fn()
      .mockResolvedValueOnce({
        data: { order_id: VALID_ORDER_ID, order_number: "ORD-0001", duplicate: false },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { order_id: VALID_ORDER_ID, order_number: "ORD-0001", duplicate: true },
        error: null,
      })
      .mockResolvedValueOnce({
        data: null,
        error: { message: "insufficient_stock: SKU-0001" },
      })
      .mockResolvedValueOnce({
        data: null,
        error: { message: "coupon_invalid" },
      })
      .mockResolvedValueOnce({
        data: null,
        error: { message: "idempotency_key_conflict" },
      });

    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "cust-1" } }, error: null }) },
      rpc: rpcMock,
    });

    const first = await placeOrderAction({
      items: [{ variantId: VALID_VARIANT_ID, quantity: 2 }],
      shippingAddressId: VALID_ADDRESS_ID,
      couponCode: "proto10",
      idempotencyKey: "idem-key-12345678",
    });
    expect(first.ok).toBe(true);
    expect(first.orderNumber).toBe("ORD-0001");
    expect(first.duplicate).toBe(false);
    expect(rpcMock).toHaveBeenCalledWith("place_order", {
      p_items: [{ variant_id: VALID_VARIANT_ID, quantity: 2 }],
      p_shipping_address_id: VALID_ADDRESS_ID,
      p_shipping_method_id: null,
      p_coupon_code: "PROTO10",
      p_idempotency_key: "idem-key-12345678",
    });

    const dup = await placeOrderAction({
      items: [{ variantId: VALID_VARIANT_ID, quantity: 2 }],
      shippingAddressId: VALID_ADDRESS_ID,
      idempotencyKey: "idem-key-12345678",
    });
    expect(dup.ok).toBe(true);
    expect(dup.duplicate).toBe(true);

    const stockFail = await placeOrderAction({
      items: [{ variantId: VALID_VARIANT_ID, quantity: 99 }],
      shippingAddressId: VALID_ADDRESS_ID,
      idempotencyKey: "idem-key-87654321",
    });
    expect(stockFail.ok).toBe(false);
    expect(stockFail.message).toContain("Insufficient stock");

    const couponFail = await placeOrderAction({
      items: [{ variantId: VALID_VARIANT_ID, quantity: 1 }],
      shippingAddressId: VALID_ADDRESS_ID,
      couponCode: "EXPIRED",
      idempotencyKey: "idem-key-99999999",
    });
    expect(couponFail.ok).toBe(false);
    expect(couponFail.message).toContain("coupon code is invalid");

    const conflictFail = await placeOrderAction({
      items: [{ variantId: VALID_VARIANT_ID, quantity: 3 }],
      shippingAddressId: VALID_ADDRESS_ID,
      idempotencyKey: "idem-key-12345678",
    });
    expect(conflictFail.ok).toBe(false);
    expect(conflictFail.message).toContain("conflicts with a previous submission");
  });

  it("enforces auth, UUID, and pending-only eligibility in cancelOwnOrderAction and keeps payment unconfigured", async () => {
    const badId = await cancelOwnOrderAction("bad-id", "Changed my mind");
    expect(badId.ok).toBe(false);

    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null }, error: null }) },
    });
    const unauth = await cancelOwnOrderAction(VALID_ORDER_ID, "Changed my mind");
    expect(unauth.ok).toBe(false);
    expect(unauth.message).toBe("Authentication required.");

    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "cust-1" } }, error: null }) },
      rpc: async () => ({ data: null, error: { message: "invalid_status" } }),
    });
    const notPending = await cancelOwnOrderAction(VALID_ORDER_ID, "Changed my mind");
    expect(notPending.ok).toBe(false);
    expect(notPending.message).toContain("Only pending orders");

    expect(unconfiguredPaymentAdapter.isConfigured).toBe(false);
    await expect(
      unconfiguredPaymentAdapter.createPaymentSession({
        orderId: VALID_ORDER_ID,
        amountMinor: 20000,
        currencyCode: "TND",
      })
    ).rejects.toThrow("not configured");
  });
});
