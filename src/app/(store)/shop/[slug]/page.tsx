import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { buildStoreMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbJsonLd, buildProductJsonLd } from "@/lib/seo/structured-data";
import { getProductBySlug } from "@/features/products/queries";
import { getPublicStoreSettings } from "@/lib/store-settings";
import { ProductGallery } from "@/features/products/components/product-gallery";
import { ProductPurchasePanel } from "@/features/products/components/product-purchase-panel";
import { StockBadge } from "@/features/products/components/stock-badge";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { product } = await getProductBySlug(slug);

  if (!product) {
    return buildStoreMetadata({
      title: "Product Not Found",
      description: "The requested product could not be found.",
      path: `/shop/${slug}`,
      noIndex: true,
    });
  }

  return buildStoreMetadata({
    title: product.name,
    description: product.shortDescription || product.description || product.name,
    path: `/shop/${product.slug}`,
  });
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [{ product, dataSource }, storeSettings] = await Promise.all([
    getProductBySlug(slug),
    getPublicStoreSettings(),
  ]);

  if (dataSource === "unavailable") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          title="Product details unavailable"
          description="The live catalog database is not connected yet."
          action={
            <Button variant="outline" asChild>
              <Link href="/shop">Return to Catalog</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (!product) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <JsonLd data={buildProductJsonLd(product)} />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Catalog", path: "/shop" },
          { name: product.name, path: `/shop/${product.slug}` },
        ])}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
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
            <li className="font-medium text-foreground">{product.name}</li>
          </ol>
        </nav>

        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to catalog
        </Link>
      </div>

      {dataSource === "dev-fixtures" && (
        <div
          role="status"
          className="rounded-md border border-border bg-surface-muted px-4 py-3 text-xs text-muted-foreground"
        >
          Showing development-only placeholder product fixture.
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <ProductGallery productName={product.name} productType={product.productType} />
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {product.categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  {cat.name}
                </Link>
              ))}
              <StockBadge status={product.overallStockStatus} />
            </div>

            <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              {product.name}
            </h1>

            {product.shortDescription && (
              <p className="text-base leading-relaxed text-muted-foreground">
                {product.shortDescription}
              </p>
            )}
          </div>

          <ProductPurchasePanel
            productId={product.id}
            productName={product.name}
            productSlug={product.slug}
            overallStockStatus={product.overallStockStatus}
            variants={product.variants}
            whatsappNumber={storeSettings.whatsappNumber}
            whatsappEnabled={storeSettings.whatsappEnabled}
          />

          {product.description && (
            <div className="border-t border-border pt-5">
              <h2 className="font-display text-xl font-semibold text-foreground">Details</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {product.description}
              </p>
            </div>
          )}

          <div className="border-t border-border pt-4 text-xs text-muted-foreground">
            Fulfillment type:{" "}
            <span className="font-medium text-foreground capitalize">{product.productType}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
