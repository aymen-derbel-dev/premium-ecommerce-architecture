import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAssertAdminAccess, mockCreateClient, mockRevalidatePath } = vi.hoisted(() => ({
  mockAssertAdminAccess: vi.fn(),
  mockCreateClient: vi.fn(),
  mockRevalidatePath: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));
vi.mock("@/lib/security/permissions", () => ({
  assertAdminAccess: mockAssertAdminAccess,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: mockCreateClient,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { createAdminOrderAction } from "@/features/admin/actions";
import { getAdminOrderCreateOptions } from "@/features/admin/queries";
import { evaluateAdminOrderCouponPreview } from "@/features/admin/components/admin-order-create-form";

const VARIANT_1 = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const VARIANT_2 = "dddddddd-dddd-dddd-dddd-dddddddddddd";
const SHIPPING_ID = "20000000-0000-0000-0000-000000000001";
const CUSTOMER_ID = "11111111-1111-1111-1111-111111111111";
const INQUIRY_ID = "30000000-0000-0000-0000-000000000001";
const ORDER_ID = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";

describe("createAdminOrderAction (Phase B — admin_create_order RPC)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks unauthenticated and non-admin callers before touching Supabase", async () => {
    mockAssertAdminAccess.mockRejectedValueOnce(new Error("UNAUTHORIZED"));
    const unauth = await createAdminOrderAction({
      customerName: "Guest",
      customerPhone: "+21620111222",
      items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 12000 }],
    });
    expect(unauth.ok).toBe(false);
    expect(unauth.message).toContain("Authentication required");

    mockAssertAdminAccess.mockRejectedValueOnce(new Error("FORBIDDEN"));
    const forbidden = await createAdminOrderAction({
      customerName: "Guest",
      customerPhone: "+21620111222",
      items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 12000 }],
    });
    expect(forbidden.ok).toBe(false);
    expect(forbidden.message).toContain("Administrator privileges required");
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("rejects invalid customer fields, currency, items, duplicates, quantities, and prices", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const cases = [
      {
        label: "empty customer name",
        input: {
          customerName: " ",
          customerPhone: "+21620111222",
          items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 1000 }],
        },
      },
      {
        label: "non-E.164 phone",
        input: {
          customerName: "Guest",
          customerPhone: "20111222",
          items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 1000 }],
        },
      },
      {
        label: "invalid email",
        input: {
          customerName: "Guest",
          customerPhone: "+21620111222",
          customerEmail: "not-an-email",
          items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 1000 }],
        },
      },
      {
        label: "unsupported currency",
        input: {
          customerName: "Guest",
          customerPhone: "+21620111222",
          currencyCode: "USD",
          items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 1000 }],
        },
      },
      {
        label: "empty items",
        input: {
          customerName: "Guest",
          customerPhone: "+21620111222",
          items: [],
        },
      },
      {
        label: "duplicate variant",
        input: {
          customerName: "Guest",
          customerPhone: "+21620111222",
          items: [
            { variantId: VARIANT_1, quantity: 1, unitPriceMinor: 1000 },
            { variantId: VARIANT_1, quantity: 2, unitPriceMinor: 1000 },
          ],
        },
      },
      {
        label: "zero quantity",
        input: {
          customerName: "Guest",
          customerPhone: "+21620111222",
          items: [{ variantId: VARIANT_1, quantity: 0, unitPriceMinor: 1000 }],
        },
      },
      {
        label: "decimal unit price",
        input: {
          customerName: "Guest",
          customerPhone: "+21620111222",
          items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 12.5 }],
        },
      },
      {
        label: "negative unit price",
        input: {
          customerName: "Guest",
          customerPhone: "+21620111222",
          items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: -500 }],
        },
      },
    ];

    for (const c of cases) {
      const res = await createAdminOrderAction(c.input);
      expect(res.ok, `Expected failure for ${c.label}`).toBe(false);
    }

    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("calls admin_create_order RPC with exact mapped arguments and never calls .from()", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const fromMock = vi.fn();
    const rpcMock = vi.fn().mockResolvedValue({
      data: {
        order_id: ORDER_ID,
        order_number: "ORD-0001",
        status: "pending",
        currency_code: "TND",
        subtotal_minor: 29000,
        discount_minor: 2900,
        shipping_minor: 7000,
        total_minor: 33100,
        inquiry_converted: true,
      },
      error: null,
    });
    mockCreateClient.mockResolvedValue({ rpc: rpcMock, from: fromMock });

    const res = await createAdminOrderAction({
      customerName: "  Customer 01  ",
      customerPhone: "+33612345678",
      customerEmail: "customer@example.com",
      userId: CUSTOMER_ID,
      currencyCode: "tnd",
      shippingMethodId: SHIPPING_ID,
      shippingMinor: 7000,
      shippingAddress: {
        recipient_name: "Customer 01",
        governorate: "Tunis",
        locality: "La Marsa",
        line1: "10 Rue Test",
        line2: "   ",
        country_code: "tn",
      },
      couponCode: "proto10",
      manualPaymentNote: "Cash on delivery agreed via WhatsApp",
      adminNotes: "Priority dispatch",
      inquiryId: INQUIRY_ID,
      items: [
        { variantId: VARIANT_1, quantity: 2, unitPriceMinor: 12000 },
        { variantId: VARIANT_2, quantity: 1, unitPriceMinor: 5000 },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.data).toEqual({
      orderId: ORDER_ID,
      orderNumber: "ORD-0001",
      status: "pending",
      currencyCode: "TND",
      subtotalMinor: 29000,
      discountMinor: 2900,
      shippingMinor: 7000,
      totalMinor: 33100,
      inquiryConverted: true,
    });
    expect(res.message).toContain("ORD-0001");
    expect(res.message).toContain("Inquiry marked as converted");

    // Never bypasses the RPC with direct table writes (orders, order_items, inventory, coupons)
    expect(fromMock).not.toHaveBeenCalled();

    expect(rpcMock).toHaveBeenCalledTimes(1);
    expect(rpcMock).toHaveBeenCalledWith("admin_create_order", {
      p_customer_name: "Customer 01",
      p_customer_phone: "+33612345678",
      p_items: [
        { variant_id: VARIANT_1, quantity: 2, unit_price_minor: 12000 },
        { variant_id: VARIANT_2, quantity: 1, unit_price_minor: 5000 },
      ],
      p_customer_email: "customer@example.com",
      p_user_id: CUSTOMER_ID,
      p_currency_code: "TND",
      p_shipping_method_id: SHIPPING_ID,
      p_shipping_minor: 7000,
      p_shipping_address: {
        recipient_name: "Customer 01",
        governorate: "Tunis",
        locality: "La Marsa",
        line1: "10 Rue Test",
        country_code: "TN",
      },
      p_coupon_code: "PROTO10",
      p_manual_payment_note: "Cash on delivery agreed via WhatsApp",
      p_admin_notes: "Priority dispatch",
      p_inquiry_id: INQUIRY_ID,
    });
  });

  it("maps RPC errors cleanly and handles empty RPC response", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const errorCases: Array<[string, string]> = [
      ["variant_unavailable: cccccccc", "inactive, deleted, or unavailable"],
      ["coupon_invalid", "invalid, expired, exhausted"],
      ["inquiry_already_converted", "already been converted"],
      ["inquiry_closed", "closed"],
      ["amount_overflow", "supported integer range"],
      ["shipping_method_invalid", "inactive or invalid"],
    ];

    for (const [rpcMsg, expectedFragment] of errorCases) {
      mockCreateClient.mockResolvedValueOnce({
        rpc: vi.fn().mockResolvedValue({ data: null, error: { message: rpcMsg } }),
        from: vi.fn(),
      });
      const res = await createAdminOrderAction({
        customerName: "Guest",
        customerPhone: "+21620111222",
        items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 12000 }],
      });
      expect(res.ok).toBe(false);
      expect(res.message.toLowerCase()).toContain(expectedFragment.toLowerCase());
    }

    mockCreateClient.mockResolvedValueOnce({
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      from: vi.fn(),
    });
    const emptyRes = await createAdminOrderAction({
      customerName: "Guest",
      customerPhone: "+21620111222",
      items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 12000 }],
    });
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.message).toContain("valid order reference");
  });

  it("treats whitespace-only shippingMinor and location-empty shippingAddress as null", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });
    const rpcMock = vi.fn().mockResolvedValue({
      data: {
        order_id: ORDER_ID,
        order_number: "ORD-0002",
        status: "pending",
        currency_code: "TND",
        subtotal_minor: 12000,
        discount_minor: 0,
        shipping_minor: 7000,
        total_minor: 19000,
        inquiry_converted: false,
      },
      error: null,
    });
    mockCreateClient.mockResolvedValue({ rpc: rpcMock, from: vi.fn() });

    const res = await createAdminOrderAction({
      customerName: "Guest",
      customerPhone: "+21620111222",
      shippingMethodId: SHIPPING_ID,
      shippingMinor: "   ",
      shippingAddress: {
        recipient_name: "Guest",
        governorate: "  ",
        locality: "",
        country_code: "TN",
      },
      items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 12000 }],
    });

    expect(res.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith(
      "admin_create_order",
      expect.objectContaining({
        p_shipping_minor: null,
        p_shipping_address: null,
      })
    );
  });

  it("rejects subtotal plus shipping overflow beyond PostgreSQL integer max", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const res = await createAdminOrderAction({
      customerName: "Guest",
      customerPhone: "+21620111222",
      shippingMinor: 7000,
      items: [{ variantId: VARIANT_1, quantity: 1, unitPriceMinor: 2_147_483_647 }],
    });

    expect(res.ok).toBe(false);
    expect(res.message).toContain("subtotal plus shipping exceeds supported maximum");
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("evaluates coupon preview start/end dates and fixed_amount currency matching Migration 18", () => {
    const nowMs = Date.parse("2026-12-26T00:00:00.000Z");
    const baseCoupon = {
      id: "40000000-0000-0000-0000-000000000001",
      code: "TEST",
      discountType: "fixed_amount" as const,
      discountValue: 5000,
      currencyCode: "TND",
      minOrderMinor: 10000,
      maxUses: 10,
      usesCount: 0,
      startsAt: null,
      endsAt: null,
      isActive: true,
    };

    expect(
      evaluateAdminOrderCouponPreview({
        couponCode: "TEST",
        subtotalMinor: 20000,
        currencyCode: "TND",
        coupons: [{ ...baseCoupon, startsAt: "2026-12-27T00:00:00.000Z" }],
        nowMs,
      })
    ).toEqual({ discountMinor: 0, couponNote: "Coupon is not active yet." });

    expect(
      evaluateAdminOrderCouponPreview({
        couponCode: "TEST",
        subtotalMinor: 20000,
        currencyCode: "TND",
        coupons: [{ ...baseCoupon, endsAt: "2026-12-25T23:59:59.000Z" }],
        nowMs,
      })
    ).toEqual({ discountMinor: 0, couponNote: "Coupon has expired." });

    expect(
      evaluateAdminOrderCouponPreview({
        couponCode: "TEST",
        subtotalMinor: 20000,
        currencyCode: "TND",
        coupons: [{ ...baseCoupon, currencyCode: "USD" }],
        nowMs,
      }).couponNote
    ).toContain("does not match order currency");

    expect(
      evaluateAdminOrderCouponPreview({
        couponCode: "TEST",
        subtotalMinor: 20000,
        currencyCode: "TND",
        coupons: [baseCoupon],
        nowMs,
      })
    ).toEqual({ discountMinor: 5000, couponNote: null });
  });

  it("filters admin_variant_pricing by loaded variant IDs and skips pricing fetch when empty", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const pricingInMock = vi.fn().mockResolvedValue({
      data: [{ variant_id: VARIANT_1, price_minor: 15000, currency_code: "TND" }],
      error: null,
    });
    const pricingSelectMock = vi.fn().mockReturnValue({ in: pricingInMock });

    const buildChain = (result: unknown) => {
      const chain: Record<string, unknown> = {};
      for (const method of ["select", "eq", "is", "in", "order", "limit"]) {
        chain[method] = vi.fn(() => chain);
      }
      chain.limit = vi.fn().mockResolvedValue(result);
      chain.order = vi.fn(() => ({ ...chain, ...Promise.resolve(result) }));
      return chain;
    };

    mockCreateClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === "admin_variant_pricing") {
          return { select: pricingSelectMock };
        }
        if (table === "product_variants") {
          return {
            select: () => ({
              eq: () => ({
                is: () => ({
                  eq: () => ({
                    is: () => ({
                      order: () => ({
                        limit: vi.fn().mockResolvedValue({
                          data: [
                            {
                              id: VARIANT_1,
                              product_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
                              sku: "SKU-0001",
                              title: "Size S",
                              products: { name: "Product 01", product_type: "physical" },
                            },
                          ],
                          error: null,
                        }),
                      }),
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === "shipping_methods" || table === "coupons") {
          return {
            select: () => ({
              eq: () => ({
                order: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
          };
        }
        if (table === "profiles") {
          return {
            select: () => ({
              order: () => ({
                limit: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
          };
        }
        if (table === "inquiries") {
          return {
            select: () => ({
              in: () => ({
                is: () => ({
                  order: () => ({
                    limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                  }),
                }),
              }),
            }),
          };
        }
        return buildChain({ data: [], error: null });
      }),
    });

    const res = await getAdminOrderCreateOptions();
    expect(pricingSelectMock).toHaveBeenCalledWith("variant_id, price_minor, currency_code");
    expect(pricingInMock).toHaveBeenCalledWith("variant_id", [VARIANT_1]);
    expect(res.options.variants[0]?.referencePriceMinor).toBe(15000);

    // When no active variants exist, admin_variant_pricing is not queried at all
    pricingSelectMock.mockClear();
    mockCreateClient.mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === "admin_variant_pricing") {
          return { select: pricingSelectMock };
        }
        if (table === "product_variants") {
          return {
            select: () => ({
              eq: () => ({
                is: () => ({
                  eq: () => ({
                    is: () => ({
                      order: () => ({
                        limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                      }),
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === "shipping_methods" || table === "coupons") {
          return {
            select: () => ({
              eq: () => ({
                order: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
          };
        }
        if (table === "profiles") {
          return {
            select: () => ({
              order: () => ({
                limit: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            in: () => ({
              is: () => ({
                order: () => ({
                  limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                }),
              }),
            }),
          }),
        };
      }),
    });

    const emptyRes = await getAdminOrderCreateOptions();
    expect(emptyRes.options.variants).toEqual([]);
    expect(pricingSelectMock).not.toHaveBeenCalled();
  });
});
