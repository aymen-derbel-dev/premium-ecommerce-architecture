import type { Metadata } from "next";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminInventory } from "@/features/admin/queries";
import { adminPaginationSchema } from "@/features/admin/schemas";
import { InventoryAdjuster } from "@/features/admin/components/inventory-adjuster";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Admin Inventory",
};

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; stock?: string; page?: string }>;
}) {
  if (!(await requireAdminPageAccess("/admin/inventory"))) {
    return null;
  }

  const raw = await searchParams;
  const parsed = adminPaginationSchema.safeParse({ q: raw.q, page: raw.page });
  const q = parsed.success ? parsed.data.q : undefined;
  const page = parsed.success ? parsed.data.page : 1;
  const stock = raw.stock;

  const { items, movements, total, totalPages, unavailable } = await getAdminInventory({
    q,
    stock,
    page,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-5">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Warehouse</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Inventory
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor variant stock levels and record audited inventory movements.
        </p>
      </div>

      <form
        method="GET"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-muted/45 p-3"
      >
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search SKU or product..."
          className="max-w-xs"
          aria-label="Search inventory"
        />
        <select
          name="stock"
          defaultValue={stock ?? ""}
          aria-label="Filter by stock state"
          className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground"
        >
          <option value="">All stock states</option>
          <option value="low_stock">Low stock</option>
          <option value="out_of_stock">Out of stock</option>
        </select>
        <Button type="submit" variant="outline">
          Filter
        </Button>
      </form>

      {unavailable ? (
        <EmptyState
          title="Inventory unavailable"
          description="Apply Supabase database migrations to manage inventory."
        />
      ) : (
        <>
          <InventoryAdjuster items={items} />

          {items.length === 0 ? (
            <EmptyState
              title="No inventory items found"
              description="Add product variants or adjust your search filters."
            />
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-soft)]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    <tr>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Product / Variant</th>
                      <th className="px-4 py-3">Available</th>
                      <th className="px-4 py-3">Threshold</th>
                      <th className="px-4 py-3">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((item) => {
                      const stateLabel = !item.trackInventory
                        ? "Untracked"
                        : item.availableQuantity <= 0
                          ? "Out of stock"
                          : item.availableQuantity <= item.lowStockThreshold
                            ? "Low stock"
                            : "In stock";
                      return (
                        <tr
                          key={item.variantId}
                          className="transition-colors hover:bg-surface-muted/35"
                        >
                          <td className="px-4 py-3 font-mono text-xs text-foreground">
                            {item.sku}
                          </td>
                          <td className="px-4 py-3 text-foreground">
                            {item.productName} · {item.variantTitle}
                          </td>
                          <td className="px-4 py-3 font-medium text-foreground">
                            {item.availableQuantity}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {item.lowStockThreshold}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                stateLabel === "Out of stock"
                                  ? "destructive"
                                  : stateLabel === "Low stock"
                                    ? "secondary"
                                    : "outline"
                              }
                            >
                              {stateLabel}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <AdminPagination
                basePath="/admin/inventory"
                page={page}
                totalPages={totalPages}
                total={total}
                searchParams={{ q, stock }}
              />
            </div>
          )}

          {movements.length > 0 ? (
            <section aria-labelledby="movements-heading" className="space-y-3">
              <h2
                id="movements-heading"
                className="font-display text-2xl font-semibold text-foreground"
              >
                Recent Inventory Movements
              </h2>
              <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-soft)]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    <tr>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Delta</th>
                      <th className="px-4 py-3">Note</th>
                      <th className="px-4 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {movements.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3 font-mono text-xs text-foreground">{m.sku}</td>
                        <td className="px-4 py-3 text-muted-foreground">{m.movementType}</td>
                        <td className="px-4 py-3 font-medium text-foreground">
                          {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{m.note ?? "—"}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {new Date(m.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
