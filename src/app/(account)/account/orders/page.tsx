import type { Metadata } from "next";
import Link from "next/link";
import { requireAuth } from "@/lib/security/permissions";
import { getOwnOrders } from "@/features/orders/queries";
import { formatPrice } from "@/lib/utils";
import { EmptyState } from "@/components/feedback/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Order History",
};

export default async function AccountOrdersPage() {
  await requireAuth("/account/orders");
  const { orders, unavailable } = await getOwnOrders();

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-4">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Order History
        </h2>
        <p className="text-sm text-muted-foreground">
          View orders linked to your authenticated account.
        </p>
      </div>

      {unavailable && (
        <div
          role="status"
          className="rounded-md border border-border bg-surface-muted px-4 py-3 text-xs text-muted-foreground"
        >
          Database orders table is not yet migrated.
        </div>
      )}

      {orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Confirmed orders linked to your account will appear here."
          action={
            <Button variant="outline" asChild>
              <Link href="/shop">Browse Catalog</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id} className="transition-colors hover:border-accent/40">
              <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border/60 bg-surface-muted/35 pb-4">
                <div>
                  <CardTitle className="font-mono text-base">{order.orderNumber}</CardTitle>
                  <CardDescription>
                    Placed {new Date(order.placedAt).toLocaleDateString()}
                  </CardDescription>
                </div>
                <span className="rounded-full border border-border bg-surface px-3 py-0.5 text-xs font-medium capitalize text-foreground">
                  {order.status}
                </span>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-4">
                <p className="tabular-nums text-sm font-medium text-foreground">
                  Total: {formatPrice(order.totalMinor, order.currencyCode)}
                </p>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/account/orders/${order.id}`}>View details</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
