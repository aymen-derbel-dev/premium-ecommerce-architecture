import { describe, expect, it } from "vitest";
import { formatDecimalPrice, formatPrice, getCurrencyDecimals } from "@/lib/utils";
import { buildProductJsonLd } from "@/lib/seo/structured-data";
import type { ProductDetailItem } from "@/features/products/types";

describe("monetary helpers & JSON-LD price formatting", () => {
  it("resolves ISO minor-unit decimals dynamically without assuming a currency", () => {
    expect(getCurrencyDecimals(null)).toBeNull();
    expect(getCurrencyDecimals("TND")).toBe(3);
    expect(getCurrencyDecimals("USD")).toBe(2);
    expect(getCurrencyDecimals("JPY")).toBe(0);
  });

  it("returns explicit unconfigured state when currency is null", () => {
    expect(formatPrice(20000, null)).toBe("Currency unselected");
    expect(formatDecimalPrice(20000, null)).toBeNull();
  });

  it("formats TND millimes with 3 decimal places and divisor 1000", () => {
    expect(formatDecimalPrice(20000, "TND")).toBe("20.000");
    const formatted = formatPrice(20000, "TND", "en-TN");
    expect(formatted).toContain("20.000");
    expect(formatted).toContain("TND");
  });

  it("formats USD with 2 decimal places and divisor 100", () => {
    expect(formatDecimalPrice(2500, "USD")).toBe("25.00");
    expect(formatPrice(2500, "USD", "en-US")).toBe("$25.00");
    expect(formatPrice(0, "USD", "en-US")).toBe("$0.00");
  });

  it("formats JPY with 0 decimal places and divisor 1", () => {
    expect(formatDecimalPrice(1500, "JPY")).toBe("1500");
    const formatted = formatPrice(1500, "JPY", "en-US");
    expect(formatted).toContain("1,500");
  });

  it("never exposes public price or priceCurrency in product JSON-LD (WhatsApp-first pricing)", () => {
    const baseProduct: ProductDetailItem = {
      id: "p1",
      name: "Product 01",
      slug: "product-01",
      shortDescription: "Test product",
      description: "Test product",
      productType: "physical",
      basePriceMinor: 20000,
      currencyCode: "TND",
      categories: [],
      variantsCount: 1,
      lowestPriceMinor: 20000,
      highestPriceMinor: 20000,
      overallStockStatus: "in_stock",
      variants: [
        {
          id: "v1",
          productId: "p1",
          sku: "SKU-0001",
          title: "Size S",
          options: { size: "Size S" },
          priceMinor: 20000,
          currencyCode: "TND",
          requiresShipping: true,
          stockStatus: "in_stock",
        },
      ],
    };

    const jsonLd = buildProductJsonLd(baseProduct);
    expect(jsonLd.offers[0]).not.toHaveProperty("price");
    expect(jsonLd.offers[0]).not.toHaveProperty("priceCurrency");
    expect(jsonLd.offers[0]).toMatchObject({
      sku: "SKU-0001",
      availability: "https://schema.org/InStock",
    });
  });
});
