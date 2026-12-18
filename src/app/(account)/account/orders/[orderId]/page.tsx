import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/security/permissions";
import { getOwnOrderById } from "@/features/orders/queries";
import { formatPrice } from "@/lib/utils";
import { CancelOrderButton } from "@/features/orders/components/cancel-order-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Order Details",
};

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  await requireAuth("/account/orders");
  const { orderId } = await params;
  const { order } = await getOwnOrderById(orderId);

  if (!order) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <Link
        href="/account/orders"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to orders
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Order {order.orderNumber}
          </h1>
          <p className="text-sm text-muted-foreground">
            Placed {new Date(order.placedAt).toLocaleString()}
          </p>
        </div>
        <span className="rounded-full border border-border px-3 py-1 text-xs font-medium capitalize">
          {order.status}
        </span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Order Items</CardTitle>
          <CardDescription>Immutable item and pricing snapshot.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">
                {item.productNameSnapshot} · {item.variantTitleSnapshot} (x{item.quantity})
              </span>
              <span className="tabular-nums font-medium">
                {formatPrice(item.lineTotalMinor, order.currencyCode)}
              </span>
            </div>
          ))}
          <div className="flex justify-between">
            <span className="text-muted-foreground">Shipping</span>
            <span className="tabular-nums">
              {formatPrice(order.shippingMinor, order.currencyCode)}
            </span>
          </div>
          {order.discountMinor > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Discount</span>
              <span className="tabular-nums">
                -{formatPrice(order.discountMinor, order.currencyCode)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">
              {formatPrice(order.totalMinor, order.currencyCode)}
            </span>
          </div>
          {order.status === "pending" && <CancelOrderButton orderId={order.id} />}
        </CardContent>
      </Card>
    </div>
  );
}
