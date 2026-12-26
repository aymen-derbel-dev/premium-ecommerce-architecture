import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminOrders } from "@/features/admin/queries";
import { adminPaginationSchema } from "@/features/admin/schemas";
import { formatPrice } from "@/lib/utils";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { EmptyState } from "@/components/feedback/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = {
  title: "Admin Orders",
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  if (!(await requireAdminPageAccess("/admin/orders"))) {
    return null;
  }

  const raw = await searchParams;
  const parsed = adminPaginationSchema.safeParse({ q: raw.q, page: raw.page });
  const q = parsed.success ? parsed.data.q : undefined;
  const page = parsed.success ? parsed.data.page : 1;
  const status = raw.status;

  const { orders, total, totalPages, unavailable } = await getAdminOrders({ q, status, page });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-widest text-accent uppercase">Fulfillment</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Orders
          </h1>
          <p className="text-sm text-muted-foreground">
            Review customer orders and perform validated RPC/status transitions.
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/orders/new">New Order</Link>
        </Button>
      </div>

      <form
        method="GET"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-muted/45 p-3"
      >
        <Input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search order #, customer, phone..."
          className="max-w-xs"
          aria-label="Search orders"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          aria-label="Filter by order status"
          className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground"
        >
          <option value="">All statuses</option>
          <option value="pending">pending</option>
          <option value="confirmed">confirmed</option>
          <option value="shipped">shipped</option>
          <option value="delivered">delivered</option>
          <option value="cancelled">cancelled</option>
        </select>
        <Button type="submit" variant="outline">
          Filter
        </Button>
      </form>

      {unavailable ? (
        <EmptyState
          title="Orders unavailable"
          description="Apply Supabase database migrations to manage orders."
        />
      ) : orders.length === 0 ? (
        <EmptyState title="No orders found" description="No orders match the current filters." />
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-soft)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/70 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Placed</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((order) => (
                  <tr key={order.id} className="transition-colors hover:bg-surface-muted/35">
                    <td className="px-4 py-3 font-mono font-medium text-foreground">
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-3 text-foreground">{order.customerName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{order.customerPhone}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{order.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {formatPrice(order.totalMinor, order.currencyCode)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(order.placedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/admin/orders/${order.id}`}>Manage</Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination
            basePath="/admin/orders"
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
