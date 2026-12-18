export type StockStatus = "in_stock" | "low_stock" | "out_of_stock" | "unavailable";

export type ProductType = "physical" | "digital";

export type CatalogSortOption = "featured" | "price-asc" | "price-desc" | "newest";

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
}

export interface ProductVariantItem {
  id: string;
  productId: string;
  sku: string;
  title: string;
  options: Record<string, string>;
  priceMinor: number;
  currencyCode: string | null;
  requiresShipping: boolean;
  stockStatus: StockStatus;
}

export interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  productType: ProductType;
  basePriceMinor: number;
  currencyCode: string | null;
  categories: Pick<CategoryItem, "id" | "name" | "slug">[];
  variantsCount: number;
  lowestPriceMinor: number;
  highestPriceMinor: number;
  overallStockStatus: StockStatus;
}

export interface ProductDetailItem extends ProductListItem {
  description: string | null;
  variants: ProductVariantItem[];
}

export interface CatalogQueryParams {
  q?: string;
  category?: string;
  sort?: CatalogSortOption;
  stock?: "all" | "in_stock";
  page?: number;
  pageSize?: number;
}

export interface CatalogListResult {
  items: ProductListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  categories: CategoryItem[];
  dataSource: "supabase" | "dev-fixtures" | "unavailable";
}
