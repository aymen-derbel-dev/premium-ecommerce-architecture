import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminAllCategories, getAdminProductById } from "@/features/admin/queries";
import { ProductForm } from "@/features/admin/components/product-form";
import { VariantManager } from "@/features/admin/components/variant-manager";
import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = {
  title: "Edit Product",
};

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  if (!(await requireAdminPageAccess(`/admin/products/${productId}`))) {
    return null;
  }

  const [{ product, variants, unavailable }, { categories }] = await Promise.all([
    getAdminProductById(productId),
    getAdminAllCategories(),
  ]);

  if (unavailable) {
    return (
      <EmptyState
        title="Catalog unavailable"
        description="Apply Supabase database migrations to manage products and variants."
      />
    );
  }

  if (!product) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{product.name}</h1>
          <p className="font-mono text-xs text-muted-foreground">{product.slug}</p>
        </div>
        <Link href="/admin/products" className="text-sm text-primary hover:underline">
          Back to products
        </Link>
      </div>

      <ProductForm product={product} categories={categories} />

      <section aria-labelledby="variants-heading" className="space-y-4">
        <h2 id="variants-heading" className="text-lg font-semibold text-foreground">
          Product Variants
        </h2>
        <VariantManager
          productId={product.id}
          defaultCurrency={product.currencyCode}
          variants={variants}
        />
      </section>
    </div>
  );
}
