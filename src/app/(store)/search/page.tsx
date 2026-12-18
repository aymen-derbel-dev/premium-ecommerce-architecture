import { Suspense } from "react";
import { buildStoreMetadata } from "@/lib/seo/metadata";
import {
  catalogSearchParamsSchema,
  type ValidatedCatalogSearchParams,
} from "@/features/products/schemas";
import { getCatalogProducts } from "@/features/products/queries";
import { ProductFilters } from "@/features/products/components/product-filters";
import { ProductSort } from "@/features/products/components/product-sort";
import { ProductGrid } from "@/features/products/components/product-grid";

export const metadata = buildStoreMetadata({
  title: "Search",
  description: "Search products in the catalog.",
  path: "/search",
  noIndex: true,
});

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const parsed = catalogSearchParamsSchema.safeParse({
    q: typeof raw.q === "string" ? raw.q : undefined,
    category: typeof raw.category === "string" ? raw.category : undefined,
    sort: typeof raw.sort === "string" ? raw.sort : undefined,
    stock: typeof raw.stock === "string" ? raw.stock : undefined,
    page: typeof raw.page === "string" ? raw.page : undefined,
  });

  const query: ValidatedCatalogSearchParams = parsed.success
    ? parsed.data
    : { q: undefined, category: undefined, sort: "featured", stock: "all", page: 1 };

  const catalog = await getCatalogProducts(query);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">
          Catalog Discovery
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Search Catalog
        </h1>
        <p className="text-sm text-muted-foreground">
          {query.q
            ? `Showing results for "${query.q}".`
            : "Enter a product name or keyword to filter the catalog."}
        </p>
      </div>

      <Suspense fallback={null}>
        <ProductFilters categories={catalog.categories} basePath="/search" />
      </Suspense>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {catalog.totalCount} {catalog.totalCount === 1 ? "result" : "results"}
        </p>
        <Suspense fallback={null}>
          <ProductSort basePath="/search" />
        </Suspense>
      </div>

      <ProductGrid
        items={catalog.items}
        emptyTitle="No matching products"
        emptyDescription="Try another keyword or clear your active filters."
        resetHref="/search"
      />
    </div>
  );
}
