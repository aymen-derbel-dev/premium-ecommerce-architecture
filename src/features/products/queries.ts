import "server-only";

import { createClient } from "@/lib/supabase/server";
import { DEV_CATEGORIES, DEV_PRODUCTS } from "@/features/products/fixtures";
import type {
  CatalogListResult,
  CatalogQueryParams,
  CategoryItem,
  ProductDetailItem,
  ProductListItem,
  ProductVariantItem,
  StockStatus,
} from "@/features/products/types";

interface DbCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
}

interface DbProductRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  product_type: "physical" | "digital";
  created_at: string;
  product_categories?: {
    categories: Pick<DbCategoryRow, "id" | "name" | "slug"> | null;
  }[];
  product_variants?: {
    id: string;
    product_id: string;
    sku: string;
    title: string;
    options: Record<string, string> | null;
    requires_shipping: boolean;
    is_active: boolean;
    deleted_at: string | null;
  }[];
}

interface DbStockStatusRow {
  variant_id: string;
  stock_status: StockStatus;
}

function deriveShortDescription(description: string | null): string | null {
  if (!description) return null;
  const normalized = description.trim();
  if (!normalized) return null;
  return normalized.length <= 160 ? normalized : `${normalized.slice(0, 157).trimEnd()}...`;
}

function deriveOverallStockStatus(statuses: StockStatus[]): StockStatus {
  if (statuses.includes("in_stock")) return "in_stock";
  if (statuses.includes("low_stock")) return "low_stock";
  if (statuses.includes("out_of_stock")) return "out_of_stock";
  return "unavailable";
}

function isCatalogUnavailableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("Could not find the table")) ||
    Boolean(error.message?.includes("Missing Supabase public configuration"))
  );
}

function filterAndSortItems(
  items: ProductListItem[],
  params: CatalogQueryParams
): {
  paged: ProductListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
} {
  let filtered = [...items];

  if (params.category) {
    filtered = filtered.filter((item) => item.categories.some((c) => c.slug === params.category));
  }

  if (params.q) {
    const query = params.q.toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        (item.shortDescription?.toLowerCase().includes(query) ?? false) ||
        item.categories.some((c) => c.name.toLowerCase().includes(query))
    );
  }

  if (params.stock === "in_stock") {
    filtered = filtered.filter((item) => item.overallStockStatus !== "out_of_stock");
  }

  switch (params.sort) {
    case "newest":
    case "featured":
    default:
      break;
  }

  const pageSize = params.pageSize ?? 12;
  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(1, params.page ?? 1), totalPages);
  const start = (page - 1) * pageSize;

  return {
    paged: filtered.slice(start, start + pageSize),
    totalCount,
    page,
    pageSize,
    totalPages,
  };
}

export async function getActiveCategories(): Promise<{
  categories: CategoryItem[];
  dataSource: "supabase" | "dev-fixtures" | "unavailable";
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, slug, description, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      if (isCatalogUnavailableError(error)) {
        return process.env.NODE_ENV === "production"
          ? { categories: [], dataSource: "unavailable" }
          : { categories: DEV_CATEGORIES, dataSource: "dev-fixtures" };
      }
      throw new Error(error.message);
    }

    const categories: CategoryItem[] = ((data ?? []) as DbCategoryRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      sortOrder: row.sort_order,
    }));

    return { categories, dataSource: "supabase" };
  } catch (err) {
    if (err instanceof Error && isCatalogUnavailableError({ message: err.message })) {
      return process.env.NODE_ENV === "production"
        ? { categories: [], dataSource: "unavailable" }
        : { categories: DEV_CATEGORIES, dataSource: "dev-fixtures" };
    }
    throw err;
  }
}

export async function getCatalogProducts(
  params: CatalogQueryParams = {}
): Promise<CatalogListResult> {
  try {
    const supabase = await createClient();

    const [{ categories, dataSource: catSource }, productsRes] = await Promise.all([
      getActiveCategories(),
      supabase
        .from("products")
        .select(
          `
          id, name, slug, description, product_type, created_at,
          product_categories ( categories ( id, name, slug ) ),
          product_variants ( id, product_id, sku, title, options, requires_shipping, is_active, deleted_at )
        `
        )
        .eq("status", "active")
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
    ]);

    if (productsRes.error) {
      if (isCatalogUnavailableError(productsRes.error)) {
        if (process.env.NODE_ENV === "production") {
          return {
            items: [],
            totalCount: 0,
            page: 1,
            pageSize: params.pageSize ?? 12,
            totalPages: 1,
            categories: [],
            dataSource: "unavailable",
          };
        }
        const { paged, totalCount, page, pageSize, totalPages } = filterAndSortItems(
          DEV_PRODUCTS,
          params
        );
        return {
          items: paged,
          totalCount,
          page,
          pageSize,
          totalPages,
          categories: DEV_CATEGORIES,
          dataSource: "dev-fixtures",
        };
      }
      throw new Error(productsRes.error.message);
    }

    const productRows = (productsRes.data ?? []) as unknown as DbProductRow[];
    const allVariantIds = productRows.flatMap((row) =>
      (row.product_variants ?? []).filter((v) => v.is_active && !v.deleted_at).map((v) => v.id)
    );

    const stockMap = new Map<string, StockStatus>();
    if (allVariantIds.length > 0) {
      const stockRes = await supabase
        .from("product_variant_stock_status")
        .select("variant_id, stock_status")
        .in("variant_id", allVariantIds);

      if (stockRes.error) {
        if (!isCatalogUnavailableError(stockRes.error)) {
          throw new Error(stockRes.error.message);
        }
      } else {
        for (const row of (stockRes.data ?? []) as DbStockStatusRow[]) {
          stockMap.set(row.variant_id, row.stock_status);
        }
      }
    }

    const mapped: ProductListItem[] = productRows.map((row) => {
      const activeVariants = (row.product_variants ?? []).filter(
        (v) => v.is_active && !v.deleted_at
      );
      const statuses = activeVariants.map(
        (v) => stockMap.get(v.id) ?? ("unavailable" as StockStatus)
      );
      const cats = (row.product_categories ?? [])
        .map((pc) => pc.categories)
        .filter((c): c is Pick<DbCategoryRow, "id" | "name" | "slug"> => c !== null);

      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        shortDescription: deriveShortDescription(row.description),
        productType: row.product_type,
        basePriceMinor: 0,
        currencyCode: null,
        categories: cats,
        variantsCount: activeVariants.length,
        lowestPriceMinor: 0,
        highestPriceMinor: 0,
        overallStockStatus: deriveOverallStockStatus(statuses),
      };
    });

    const { paged, totalCount, page, pageSize, totalPages } = filterAndSortItems(mapped, params);

    return {
      items: paged,
      totalCount,
      page,
      pageSize,
      totalPages,
      categories,
      dataSource: catSource,
    };
  } catch (err) {
    if (err instanceof Error && isCatalogUnavailableError({ message: err.message })) {
      if (process.env.NODE_ENV !== "production") {
        const { paged, totalCount, page, pageSize, totalPages } = filterAndSortItems(
          DEV_PRODUCTS,
          params
        );
        return {
          items: paged,
          totalCount,
          page,
          pageSize,
          totalPages,
          categories: DEV_CATEGORIES,
          dataSource: "dev-fixtures",
        };
      }
      return {
        items: [],
        totalCount: 0,
        page: 1,
        pageSize: params.pageSize ?? 12,
        totalPages: 1,
        categories: [],
        dataSource: "unavailable",
      };
    }
    throw err;
  }
}

export async function getProductBySlug(slug: string): Promise<{
  product: ProductDetailItem | null;
  dataSource: "supabase" | "dev-fixtures" | "unavailable";
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("products")
      .select(
        `
        id, name, slug, description, product_type, created_at,
        product_categories ( categories ( id, name, slug ) ),
        product_variants ( id, product_id, sku, title, options, requires_shipping, is_active, deleted_at )
      `
      )
      .eq("slug", slug)
      .eq("status", "active")
      .is("deleted_at", null)
      .maybeSingle();

    if (error) {
      if (isCatalogUnavailableError(error)) {
        if (process.env.NODE_ENV === "production") {
          return { product: null, dataSource: "unavailable" };
        }
        return {
          product: DEV_PRODUCTS.find((p) => p.slug === slug) ?? null,
          dataSource: "dev-fixtures",
        };
      }
      throw new Error(error.message);
    }

    if (!data) {
      return { product: null, dataSource: "supabase" };
    }

    const row = data as unknown as DbProductRow;
    const activeVariants = (row.product_variants ?? []).filter((v) => v.is_active && !v.deleted_at);

    const variantIds = activeVariants.map((v) => v.id);
    const stockMap = new Map<string, StockStatus>();
    if (variantIds.length > 0) {
      const { data: stockData, error: stockError } = await supabase
        .from("product_variant_stock_status")
        .select("variant_id, stock_status")
        .in("variant_id", variantIds);

      if (stockError) {
        if (!isCatalogUnavailableError(stockError)) {
          throw new Error(stockError.message);
        }
      } else {
        for (const s of (stockData ?? []) as DbStockStatusRow[]) {
          stockMap.set(s.variant_id, s.stock_status);
        }
      }
    }

    const variants: ProductVariantItem[] = activeVariants.map((v) => ({
      id: v.id,
      productId: v.product_id,
      sku: v.sku,
      title: v.title,
      options: v.options ?? {},
      priceMinor: 0,
      currencyCode: null,
      requiresShipping: v.requires_shipping,
      stockStatus: stockMap.get(v.id) ?? "unavailable",
    }));

    const cats = (row.product_categories ?? [])
      .map((pc) => pc.categories)
      .filter((c): c is Pick<DbCategoryRow, "id" | "name" | "slug"> => c !== null);

    return {
      product: {
        id: row.id,
        name: row.name,
        slug: row.slug,
        shortDescription: deriveShortDescription(row.description),
        description: row.description,
        productType: row.product_type,
        basePriceMinor: 0,
        currencyCode: null,
        categories: cats,
        variantsCount: variants.length,
        lowestPriceMinor: 0,
        highestPriceMinor: 0,
        overallStockStatus: deriveOverallStockStatus(variants.map((v) => v.stockStatus)),
        variants,
      },
      dataSource: "supabase",
    };
  } catch (err) {
    if (err instanceof Error && isCatalogUnavailableError({ message: err.message })) {
      if (process.env.NODE_ENV !== "production") {
        return {
          product: DEV_PRODUCTS.find((p) => p.slug === slug) ?? null,
          dataSource: "dev-fixtures",
        };
      }
      return { product: null, dataSource: "unavailable" };
    }
    throw err;
  }
}
