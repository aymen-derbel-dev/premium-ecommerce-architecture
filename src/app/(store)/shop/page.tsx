import { Suspense } from "react";
import Link from "next/link";
import { buildStoreMetadata } from "@/lib/seo/metadata";
import {
  catalogSearchParamsSchema,
  type ValidatedCatalogSearchParams,
} from "@/features/products/schemas";
import { getCatalogProducts } from "@/features/products/queries";
import { ProductFilters } from "@/features/products/components/product-filters";
import { ProductSort } from "@/features/products/components/product-sort";
import { ProductGrid } from "@/features/products/components/product-grid";
import { Button } from "@/components/ui/button";

export const metadata = buildStoreMetadata({
  title: "Catalog",
  description: "Browse active products, categories, variants, and availability.",
  path: "/shop",
});

export default async function ShopPage({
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
          Curated Collection
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Catalog
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Browse available items, filter by category or stock status, and connect on WhatsApp for
          pricing and delivery.
        </p>
      </div>

      {catalog.dataSource === "dev-fixtures" && (
        <div
          role="status"
          className="rounded-md border border-border bg-surface-muted px-4 py-3 text-xs text-muted-foreground"
        >
          Showing development-only placeholder catalog fixtures.
        </div>
      )}

      {catalog.dataSource === "unavailable" && (
        <div
          role="status"
          className="rounded-md border border-border bg-surface-muted px-4 py-3 text-sm text-muted-foreground"
        >
          The product catalog is not connected to live database tables yet.
        </div>
      )}

      <Suspense fallback={null}>
        <ProductFilters categories={catalog.categories} basePath="/shop" />
      </Suspense>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {catalog.totalCount} {catalog.totalCount === 1 ? "product" : "products"}
        </p>
        <Suspense fallback={null}>
          <ProductSort basePath="/shop" />
        </Suspense>
      </div>

      <ProductGrid items={catalog.items} />

      {catalog.totalPages > 1 && (
        <nav
          aria-label="Catalog pagination"
          className="flex items-center justify-center gap-2 pt-4"
        >
          {Array.from({ length: catalog.totalPages }, (_, i) => i + 1).map((pageNum) => (
            <Button
              key={pageNum}
              variant={pageNum === catalog.page ? "default" : "outline"}
              size="sm"
              asChild
            >
              <Link
                href={{
                  pathname: "/shop",
                  query: {
                    ...(query.q ? { q: query.q } : {}),
                    ...(query.category ? { category: query.category } : {}),
                    ...(query.sort !== "featured" ? { sort: query.sort } : {}),
                    ...(query.stock !== "all" ? { stock: query.stock } : {}),
                    page: String(pageNum),
                  },
                }}
              >
                {pageNum}
              </Link>
            </Button>
          ))}
        </nav>
      )}
    </div>
  );
}
