import { siteConfig } from "@/config/site";

export interface ProductWhatsAppInquiry {
  productName: string;
  sku: string;
  variantTitle?: string | null;
  options?: Record<string, string>;
  quantity: number;
  whatsappNumber?: string | null;
}

export interface CartWhatsAppItem {
  productName: string;
  variantTitle: string;
  sku: string;
  quantity: number;
}

function sanitizePhoneNumber(raw: string): string {
  return raw.replace(/\D/g, "");
}

/**
 * Resolves the store WhatsApp business number from an explicit override
 * (e.g. admin store_settings) or siteConfig/env. Never invents a fallback number.
 */
export function getStoreWhatsAppNumber(overrideNumber?: string | null): string | null {
  if (!siteConfig.features.whatsappOrdering) {
    return null;
  }
  const candidate = overrideNumber ?? siteConfig.features.whatsappNumber;
  if (!candidate) {
    return null;
  }
  const sanitized = sanitizePhoneNumber(candidate);
  return sanitized.length >= 7 && sanitized.length <= 15 ? sanitized : null;
}

export function buildGeneralWhatsAppUrl(
  message?: string,
  overrideNumber?: string | null
): string | null {
  const phone = getStoreWhatsAppNumber(overrideNumber);
  if (!phone) return null;

  const text = message?.trim() || "Hello, I would like to inquire about your products and prices.";
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function buildProductWhatsAppUrl(inquiry: ProductWhatsAppInquiry): string | null {
  const phone = getStoreWhatsAppNumber(inquiry.whatsappNumber);
  if (!phone) return null;

  const optionEntries = inquiry.options ? Object.entries(inquiry.options) : [];
  const optionText =
    optionEntries.length > 0
      ? optionEntries.map(([key, value]) => `${key}: ${value}`).join(", ")
      : inquiry.variantTitle || "";

  const lines = [
    "Hello, I would like to inquire about the price and availability of:",
    `- Product: ${inquiry.productName}`,
    optionText ? `- Variant: ${optionText}` : null,
    `- SKU: ${inquiry.sku}`,
    `- Quantity: ${inquiry.quantity}`,
  ].filter(Boolean);

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildCartWhatsAppUrl(
  items: CartWhatsAppItem[],
  overrideNumber?: string | null
): string | null {
  const phone = getStoreWhatsAppNumber(overrideNumber);
  if (!phone || items.length === 0) return null;

  const lines = [
    "Hello, I would like to inquire about the price and availability of these items:",
    ...items.map(
      (item, idx) =>
        `${idx + 1}. ${item.productName} (${item.variantTitle} · SKU: ${item.sku}) × ${item.quantity}`
    ),
  ];

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}
