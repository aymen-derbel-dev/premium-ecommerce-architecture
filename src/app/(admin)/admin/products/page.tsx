import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminProducts } from "@/features/admin/queries";
import { adminPaginationSchema } from "@/features/admin/schemas";
import { formatPrice } from "@/lib/utils";
import { EmptyState } from "@/components/feedback/empty-state";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { ProductStatusToggle } from "@/features/admin/components/product-status-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Admin Products",
};

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  if (!(await requireAdminPageAccess("/admin/products"))) {
    return null;
  }

  const raw = await searchParams;
  const parsed = adminPaginationSchema.safeParse({ q: raw.q, page: raw.page });
  const q = parsed.success ? parsed.data.q : undefined;
  const page = parsed.success ? parsed.data.page : 1;
  const status = raw.status;

  const { products, total, totalPages, unavailable } = await getAdminProducts({ q, status, page });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-widest text-accent uppercase">Catalog</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Products
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage catalog products, publication states, and variants.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/products/new">New Product</Link>
        </Button>
      </div>

      <form
        method="GET"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-muted/45 p-3"
      >
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search name or slug..."
          className="max-w-xs"
          aria-label="Search products"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          aria-label="Filter by product status"
          className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground"
        >
          <option value="">All statuses</option>
          <option value="active">active</option>
          <option value="draft">draft</option>
          <option value="archived">archived</option>
        </select>
        <Button type="submit" variant="outline">
          Filter
        </Button>
      </form>

      {unavailable ? (
        <EmptyState
          title="Products unavailable"
          description="Apply Supabase database migrations to manage products."
        />
      ) : products.length === 0 ? (
        <EmptyState
          title="No products found"
          description="Create your first product or adjust your search filters."
        />
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-soft)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Base Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((product) => (
                  <tr key={product.id} className="transition-colors hover:bg-surface-muted/35">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{product.name}</div>
                      <div className="font-mono text-xs text-muted-foreground">{product.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{product.productType}</td>
                    <td className="px-4 py-3 text-foreground">
                      {formatPrice(product.basePriceMinor, product.currencyCode)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={product.status === "active" ? "default" : "secondary"}>
                        {product.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/admin/products/${product.id}`}>Edit & Variants</Link>
                        </Button>
                        <ProductStatusToggle
                          productId={product.id}
                          currentStatus={product.status}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination
            basePath="/admin/products"
            page={page}
            totalPages={totalPages}
            total={total}
            searchParams={{ q, status }}
          />
        </div>
      )}
    </div>
  );
}
