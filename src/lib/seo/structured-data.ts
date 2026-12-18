import { getPublicEnv } from "@/lib/env";
import { siteConfig } from "@/config/site";
import type { ProductDetailItem } from "@/features/products/types";

export function buildOrganizationJsonLd() {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    url: NEXT_PUBLIC_SITE_URL,
    description: siteConfig.description,
  };
}

export function buildBreadcrumbJsonLd(items: { name: string; path: string }[]) {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${baseUrl}${item.path.startsWith("/") ? item.path : `/${item.path}`}`,
    })),
  };
}

export function buildProductJsonLd(product: ProductDetailItem) {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || product.shortDescription || product.name,
    url: `${baseUrl}/shop/${product.slug}`,
    sku: product.variants[0]?.sku,
    offers: product.variants.map((variant) => ({
      "@type": "Offer",
      sku: variant.sku,
      ...(variant.stockStatus === "unavailable"
        ? {}
        : {
            availability:
              variant.stockStatus === "out_of_stock"
                ? "https://schema.org/OutOfStock"
                : "https://schema.org/InStock",
          }),
      url: `${baseUrl}/shop/${product.slug}`,
    })),
  };
}
