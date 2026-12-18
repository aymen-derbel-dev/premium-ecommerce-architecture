import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminAllCategories } from "@/features/admin/queries";
import { ProductForm } from "@/features/admin/components/product-form";
import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = {
  title: "New Product",
};

export default async function AdminNewProductPage() {
  if (!(await requireAdminPageAccess("/admin/products/new"))) {
    return null;
  }

  const { categories, unavailable } = await getAdminAllCategories();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">New Product</h1>
        <Link href="/admin/products" className="text-sm text-primary hover:underline">
          Back to products
        </Link>
      </div>

      {unavailable ? (
        <EmptyState
          title="Catalog unavailable"
          description="Apply Supabase database migrations before creating products."
        />
      ) : (
        <ProductForm categories={categories} />
      )}
    </div>
  );
}
