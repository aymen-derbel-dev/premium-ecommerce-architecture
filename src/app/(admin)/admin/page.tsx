import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminDashboardSummary } from "@/features/admin/queries";
import { formatPrice } from "@/lib/utils";
import { EmptyState } from "@/components/feedback/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Admin Overview",
};

export default async function AdminDashboardPage() {
  if (!(await requireAdminPageAccess("/admin"))) {
    return null;
  }

  const { summary, unavailable } = await getAdminDashboardSummary();

  if (unavailable || !summary) {
    return (
      <div className="space-y-6">
        <div className="space-y-1 border-b border-border pb-5">
          <p className="text-xs font-semibold tracking-widest text-accent uppercase">Operations</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Admin Overview
          </h1>
        </div>
        <EmptyState
          title="Database schema unavailable"
          description="Admin operational metrics will appear here once Supabase migrations are applied."
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-widest text-accent uppercase">Operations</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Admin Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            Operational summary across catalog, inventory, orders, and coupons.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/admin/products/new">New Product</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin/orders">Manage Orders</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-surface shadow-[var(--shadow-soft)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Catalog Products
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-display text-3xl font-semibold text-foreground tabular-nums">
              {summary.totalProducts}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.activeProducts} active · {summary.totalCategories} categories
            </p>
          </CardContent>
        </Card>

        <Card className="bg-surface shadow-[var(--shadow-soft)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-display text-3xl font-semibold text-foreground tabular-nums">
              {summary.totalOrders}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.pendingOrders} pending · {summary.confirmedOrders} confirmed
            </p>
          </CardContent>
        </Card>

        <Card className="bg-surface-muted/60 shadow-[var(--shadow-soft)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold tracking-wider text-accent uppercase">
              Inventory Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-display text-3xl font-semibold text-foreground tabular-nums">
              {summary.lowStockCount + summary.outOfStockCount}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary.outOfStockCount} out of stock · {summary.lowStockCount} low stock
            </p>
          </CardContent>
        </Card>

        <Card className="bg-surface shadow-[var(--shadow-soft)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Active Coupons
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-display text-3xl font-semibold text-foreground tabular-nums">
              {summary.activeCoupons}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Currently enabled promotions</p>
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="recent-orders-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="recent-orders-heading"
            className="font-display text-2xl font-semibold text-foreground"
          >
            Recent Orders
          </h2>
          <Link href="/admin/orders" className="text-sm font-medium text-accent hover:underline">
            View all orders
          </Link>
        </div>

        {summary.recentOrders.length === 0 ? (
          <EmptyState
            title="No orders yet"
            description="Orders created from confirmed inquiries will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {summary.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="px-4 py-3 font-mono font-medium text-foreground">
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-3 text-foreground">{order.customerName}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{order.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {formatPrice(order.totalMinor, order.currencyCode)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
