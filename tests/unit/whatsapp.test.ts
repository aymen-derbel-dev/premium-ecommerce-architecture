import { describe, expect, it } from "vitest";
import {
  buildCartWhatsAppUrl,
  buildGeneralWhatsAppUrl,
  buildProductWhatsAppUrl,
  getStoreWhatsAppNumber,
} from "@/lib/whatsapp";

describe("WhatsApp-first inquiry link builders", () => {
  it("returns null when no WhatsApp number is configured", () => {
    expect(getStoreWhatsAppNumber(null)).toBeNull();
    expect(buildGeneralWhatsAppUrl("Hello", null)).toBeNull();
    expect(
      buildProductWhatsAppUrl({
        productName: "Product 01",
        sku: "SKU-0001",
        quantity: 1,
        whatsappNumber: null,
      })
    ).toBeNull();
  });

  it("builds valid wa.me product and cart links without exposing prices when configured", () => {
    expect(getStoreWhatsAppNumber("+216 50 556 294")).toBe("21650556294");

    const productUrl = buildProductWhatsAppUrl({
      productName: "Product 01",
      sku: "SKU-0001",
      variantTitle: "Size M",
      options: { size: "Size M" },
      quantity: 2,
      whatsappNumber: "21650556294",
    });

    expect(productUrl).not.toBeNull();
    expect(productUrl).toContain("https://wa.me/21650556294?text=");
    const decodedProduct = decodeURIComponent(productUrl!.split("?text=")[1]!);
    expect(decodedProduct).toContain("Product 01");
    expect(decodedProduct).toContain("SKU-0001");
    expect(decodedProduct).toContain("size: Size M");
    expect(decodedProduct).toContain("Quantity: 2");
    expect(decodedProduct).not.toContain("TND");

    const cartUrl = buildCartWhatsAppUrl(
      [{ productName: "Product 01", variantTitle: "Size M", sku: "SKU-0001", quantity: 3 }],
      "21650556294"
    );
    expect(cartUrl).toContain("https://wa.me/21650556294?text=");
  });
});
