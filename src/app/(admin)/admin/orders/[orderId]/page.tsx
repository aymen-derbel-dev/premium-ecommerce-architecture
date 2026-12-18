import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPageAccess } from "@/lib/security/permissions";
import { getAdminOrderById } from "@/features/admin/queries";
import { formatPrice } from "@/lib/utils";
import { OrderStatusControls } from "@/features/admin/components/order-status-controls";
import { EmptyState } from "@/components/feedback/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Admin Order Details",
};

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  if (!(await requireAdminPageAccess(`/admin/orders/${orderId}`))) {
    return null;
  }

  const { order, unavailable } = await getAdminOrderById(orderId);

  if (unavailable) {
    return (
      <EmptyState
        title="Orders unavailable"
        description="Apply Supabase database migrations to inspect order details."
      />
    );
  }

  if (!order) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-2xl font-semibold text-foreground">
              {order.orderNumber}
            </h1>
            <Badge variant="outline">{order.status}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Placed {new Date(order.placedAt).toLocaleString()}
          </p>
        </div>
        <Link href="/admin/orders" className="text-sm text-primary hover:underline">
          Back to orders
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Order Transitions</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderStatusControls orderId={order.id} currentStatus={order.status} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Customer & Shipping</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">{order.customerName}</p>
            <p>{order.customerPhone}</p>
            {order.customerEmail ? <p>{order.customerEmail}</p> : null}
            {order.shippingMethodNameSnapshot ? (
              <p>Shipping Method: {order.shippingMethodNameSnapshot}</p>
            ) : null}
            {order.couponCodeSnapshot ? <p>Coupon: {order.couponCodeSnapshot}</p> : null}
            {order.cancelReason ? <p>Cancel Reason: {order.cancelReason}</p> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Totals ({order.currencyCode})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatPrice(order.subtotalMinor, order.currencyCode)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Discount</span>
              <span>-{formatPrice(order.discountMinor, order.currencyCode)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Shipping</span>
              <span>{formatPrice(order.shippingMinor, order.currencyCode)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-semibold text-foreground">
              <span>Total</span>
              <span>{formatPrice(order.totalMinor, order.currencyCode)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Unit Price</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3 text-right">Line Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                  {item.skuSnapshot}
                </td>
                <td className="px-4 py-3 text-foreground">
                  {item.productNameSnapshot} · {item.variantTitleSnapshot}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {formatPrice(item.unitPriceMinor, order.currencyCode)}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{item.quantity}</td>
                <td className="px-4 py-3 text-right font-medium text-foreground">
                  {formatPrice(item.lineTotalMinor, order.currencyCode)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
