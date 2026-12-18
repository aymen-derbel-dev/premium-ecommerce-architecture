import Link from "next/link";
import { XCircle } from "lucide-react";
import { buildStoreMetadata } from "@/lib/seo/metadata";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: "Checkout Cancelled",
  description: "Checkout flow cancelled.",
  path: "/checkout/cancelled",
  noIndex: true,
});

export default function CheckoutCancelledPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 lg:px-8">
      <Card>
        <CardHeader className="space-y-3">
          <XCircle className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <CardTitle className="text-2xl">Checkout Cancelled</CardTitle>
          <CardDescription>No order was placed. Your cart items remain saved.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/cart">Return to Cart</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/shop">Browse Catalog</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
