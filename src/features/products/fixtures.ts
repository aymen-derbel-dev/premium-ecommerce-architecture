import type { CategoryItem, ProductDetailItem } from "@/features/products/types";

/**
 * DEVELOPMENT-ONLY FIXTURES.
 * Mirrors placeholder catalog (Category A/B, Product 01..04, SKU-0001..0006).
 * Product 05 (draft) is intentionally omitted from the active storefront catalog.
 * Currency remains null (unselected) until business configuration is approved.
 * Used only in non-production environments when Supabase catalog tables are not yet applied.
 */
export const DEV_CATEGORIES: CategoryItem[] = [
  {
    id: "dev-cat-a",
    name: "Category A",
    slug: "category-a",
    description: "Development fixture category A.",
    sortOrder: 1,
  },
  {
    id: "dev-cat-b",
    name: "Category B",
    slug: "category-b",
    description: "Development fixture category B.",
    sortOrder: 2,
  },
];

export const DEV_PRODUCTS: ProductDetailItem[] = [
  {
    id: "dev-prod-01",
    name: "Product 01",
    slug: "product-01",
    shortDescription: "Development fixture item 01 with two size variants.",
    description: "Development-only placeholder description for Product 01.",
    productType: "physical",
    basePriceMinor: 2000,
    currencyCode: null,
    categories: [{ id: "dev-cat-a", name: "Category A", slug: "category-a" }],
    variantsCount: 2,
    lowestPriceMinor: 2000,
    highestPriceMinor: 2000,
    overallStockStatus: "in_stock",
    variants: [
      {
        id: "dev-var-01",
        productId: "dev-prod-01",
        sku: "SKU-0001",
        title: "Size S / Color 1",
        options: { color: "Color 1", size: "Size S" },
        priceMinor: 2000,
        currencyCode: null,
        requiresShipping: true,
        stockStatus: "in_stock",
      },
      {
        id: "dev-var-02",
        productId: "dev-prod-01",
        sku: "SKU-0002",
        title: "Size M / Color 1",
        options: { color: "Color 1", size: "Size M" },
        priceMinor: 2000,
        currencyCode: null,
        requiresShipping: true,
        stockStatus: "in_stock",
      },
    ],
  },
  {
    id: "dev-prod-02",
    name: "Product 02",
    slug: "product-02",
    shortDescription: "Development fixture item 02 with in-stock and out-of-stock variants.",
    description:
      "Development-only placeholder description for Product 02 (SKU-0003 in stock, SKU-0004 out of stock).",
    productType: "physical",
    basePriceMinor: 3500,
    currencyCode: null,
    categories: [{ id: "dev-cat-a", name: "Category A", slug: "category-a" }],
    variantsCount: 2,
    lowestPriceMinor: 3500,
    highestPriceMinor: 3500,
    overallStockStatus: "in_stock",
    variants: [
      {
        id: "dev-var-03",
        productId: "dev-prod-02",
        sku: "SKU-0003",
        title: "Size M / Color 2",
        options: { color: "Color 2", size: "Size M" },
        priceMinor: 3500,
        currencyCode: null,
        requiresShipping: true,
        stockStatus: "in_stock",
      },
      {
        id: "dev-var-04",
        productId: "dev-prod-02",
        sku: "SKU-0004",
        title: "Size L / Color 2",
        options: { color: "Color 2", size: "Size L" },
        priceMinor: 3500,
        currencyCode: null,
        requiresShipping: true,
        stockStatus: "out_of_stock",
      },
    ],
  },
  {
    id: "dev-prod-03",
    name: "Product 03",
    slug: "product-03",
    shortDescription: "Development fixture item 03 in Category B.",
    description: "Development-only placeholder description for Product 03.",
    productType: "physical",
    basePriceMinor: 1500,
    currencyCode: null,
    categories: [{ id: "dev-cat-b", name: "Category B", slug: "category-b" }],
    variantsCount: 1,
    lowestPriceMinor: 1500,
    highestPriceMinor: 1500,
    overallStockStatus: "in_stock",
    variants: [
      {
        id: "dev-var-05",
        productId: "dev-prod-03",
        sku: "SKU-0005",
        title: "Size S / Color 1",
        options: { color: "Color 1", size: "Size S" },
        priceMinor: 1500,
        currencyCode: null,
        requiresShipping: true,
        stockStatus: "in_stock",
      },
    ],
  },
  {
    id: "dev-prod-04",
    name: "Product 04",
    slug: "product-04",
    shortDescription: "Development fixture item 04 demonstrating the low-stock state.",
    description:
      "Development-only placeholder description for Product 04 demonstrating low_stock status.",
    productType: "physical",
    basePriceMinor: 5000,
    currencyCode: null,
    categories: [{ id: "dev-cat-b", name: "Category B", slug: "category-b" }],
    variantsCount: 1,
    lowestPriceMinor: 5000,
    highestPriceMinor: 5000,
    overallStockStatus: "low_stock",
    variants: [
      {
        id: "dev-var-06",
        productId: "dev-prod-04",
        sku: "SKU-0006",
        title: "Size L / Color 1",
        options: { color: "Color 1", size: "Size L" },
        priceMinor: 5000,
        currencyCode: null,
        requiresShipping: true,
        stockStatus: "low_stock",
      },
    ],
  },
];
