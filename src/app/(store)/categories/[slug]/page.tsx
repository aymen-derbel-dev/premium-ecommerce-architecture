import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildStoreMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbJsonLd } from "@/lib/seo/structured-data";
import { catalogSearchParamsSchema } from "@/features/products/schemas";
import { getActiveCategories, getCatalogProducts } from "@/features/products/queries";
import { ProductFilters } from "@/features/products/components/product-filters";
import { ProductSort } from "@/features/products/components/product-sort";
import { ProductGrid } from "@/features/products/components/product-grid";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { categories } = await getActiveCategories();
  const category = categories.find((c) => c.slug === slug);

  if (!category) {
    return buildStoreMetadata({
      title: "Category Not Found",
      description: "The requested category could not be found.",
      path: `/categories/${slug}`,
      noIndex: true,
    });
  }

  return buildStoreMetadata({
    title: category.name,
    description: category.description || `Browse products in ${category.name}.`,
    path: `/categories/${category.slug}`,
  });
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const raw = await searchParams;
  const parsed = catalogSearchParamsSchema.safeParse({
    q: typeof raw.q === "string" ? raw.q : undefined,
    sort: typeof raw.sort === "string" ? raw.sort : undefined,
    stock: typeof raw.stock === "string" ? raw.stock : undefined,
    page: typeof raw.page === "string" ? raw.page : undefined,
  });

  const query = parsed.success
    ? parsed.data
    : { sort: "featured" as const, stock: "all" as const, page: 1 };

  const catalog = await getCatalogProducts({ ...query, category: slug });
  if (catalog.dataSource === "unavailable") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          title="Category temporarily unavailable"
          description="The live catalog database is not connected yet."
          action={
            <Button variant="outline" asChild>
              <Link href="/shop">Back to Catalog</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const category = catalog.categories.find((c) => c.slug === slug);

  if (!category) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Catalog", path: "/shop" },
          { name: category.name, path: `/categories/${category.slug}` },
        ])}
      />

      <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
        <ol className="flex items-center gap-2">
          <li>
            <Link href="/" className="hover:text-foreground">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/shop" className="hover:text-foreground">
              Catalog
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="font-medium text-foreground">{category.name}</li>
        </ol>
      </nav>

      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Collection</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {category.name}
        </h1>
        {category.description && (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {category.description}
          </p>
        )}
      </div>

      <Suspense fallback={null}>
        <ProductFilters
          categories={catalog.categories}
          basePath={`/categories/${category.slug}`}
          hideCategorySelect
        />
      </Suspense>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {catalog.totalCount} {catalog.totalCount === 1 ? "product" : "products"}
        </p>
        <Suspense fallback={null}>
          <ProductSort basePath={`/categories/${category.slug}`} />
        </Suspense>
      </div>

      <ProductGrid items={catalog.items} resetHref={`/categories/${category.slug}`} />
    </div>
  );
}
