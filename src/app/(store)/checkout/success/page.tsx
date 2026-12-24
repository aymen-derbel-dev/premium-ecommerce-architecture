import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { buildStoreMetadata } from "@/lib/seo/metadata";
import { getAuthenticatedUser } from "@/lib/security/permissions";
import { getOwnOrderById } from "@/features/orders/queries";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: "Order Submitted",
  description: "Order confirmation status.",
  path: "/checkout/success",
  noIndex: true,
});

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const orderId = typeof raw.orderId === "string" ? raw.orderId : "";
  const orderNumberParam = typeof raw.orderNumber === "string" ? raw.orderNumber : "";

  const user = await getAuthenticatedUser();
  const { order } = user && orderId ? await getOwnOrderById(orderId) : { order: null };

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 lg:px-8">
      <Card className="overflow-hidden border-border shadow-[var(--shadow-card)]">
        <CardHeader className="atelier-grid-bg space-y-3 border-b border-border bg-surface-muted/60">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface shadow-sm">
            <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
          </div>
          <CardTitle className="font-display text-3xl">
            {order ? `Order ${order.orderNumber} Submitted` : "Order Submitted"}
          </CardTitle>
          <CardDescription>
            {order
              ? `Status: ${order.status} · Total: ${formatPrice(order.totalMinor, order.currencyCode)}`
              : orderNumberParam
                ? `Reference: ${orderNumberParam}`
                : "Your order has been recorded."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-6">
          <p className="text-sm text-muted-foreground">
            Order status is read strictly from server records. Payment processing remains separate
            from order submission.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/account/orders">View Order History</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/shop">Continue Browsing</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
