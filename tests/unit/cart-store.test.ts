import { beforeEach, describe, expect, it } from "vitest";
import { sanitizePersistedCartItems, useCartStore } from "@/stores/cart-store";

const SAMPLE_ITEM = {
  variantId: "var-1",
  productId: "prod-1",
  productName: "Product 01",
  productSlug: "product-01",
  sku: "SKU-0001",
  variantTitle: "Size S / Color 1",
  unitPriceMinor: 2000,
  currencyCode: null,
};

describe("cart-store quantity validation", () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
  });

  it("ignores NaN, Infinity, decimals, and non-positive quantities on addItem", () => {
    const store = useCartStore.getState();
    store.addItem(SAMPLE_ITEM, Number.NaN);
    store.addItem(SAMPLE_ITEM, Number.POSITIVE_INFINITY);
    store.addItem(SAMPLE_ITEM, Number.NEGATIVE_INFINITY);
    store.addItem(SAMPLE_ITEM, 1.5);
    store.addItem(SAMPLE_ITEM, 0);
    store.addItem(SAMPLE_ITEM, -3);

    expect(useCartStore.getState().items).toEqual([]);
  });

  it("clamps valid finite integer quantities between 1 and 99", () => {
    const store = useCartStore.getState();
    store.addItem(SAMPLE_ITEM, 150);
    expect(useCartStore.getState().items[0]?.quantity).toBe(99);

    store.updateQuantity("var-1", 5);
    expect(useCartStore.getState().items[0]?.quantity).toBe(5);

    store.updateQuantity("var-1", 200);
    expect(useCartStore.getState().items[0]?.quantity).toBe(99);
  });

  it("ignores invalid quantities on updateQuantity without corrupting state, and removes on 0", () => {
    const store = useCartStore.getState();
    store.addItem(SAMPLE_ITEM, 3);

    store.updateQuantity("var-1", Number.NaN);
    store.updateQuantity("var-1", Number.POSITIVE_INFINITY);
    store.updateQuantity("var-1", 2.75);
    store.updateQuantity("var-1", -1);
    expect(useCartStore.getState().items[0]?.quantity).toBe(3);

    store.updateQuantity("var-1", 0);
    expect(useCartStore.getState().items).toEqual([]);
  });

  it("sanitizes malformed persisted localStorage cart items", () => {
    const sanitized = sanitizePersistedCartItems([
      null,
      { variantId: "bad-nan", quantity: Number.NaN },
      { ...SAMPLE_ITEM, variantId: "bad-decimal", quantity: 1.5 },
      { ...SAMPLE_ITEM, variantId: "bad-neg", quantity: -2 },
      { ...SAMPLE_ITEM, variantId: "valid-clamp", quantity: 120 },
    ]);

    expect(sanitized).toHaveLength(1);
    expect(sanitized[0]?.variantId).toBe("valid-clamp");
    expect(sanitized[0]?.quantity).toBe(99);
  });
});
