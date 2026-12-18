"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useWishlistStore } from "@/stores/wishlist-store";
import { StockBadge } from "@/features/products/components/stock-badge";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export function WishlistView() {
  const items = useWishlistStore((s) => s.items);
  const removeItem = useWishlistStore((s) => s.removeItem);
  const clearWishlist = useWishlistStore((s) => s.clearWishlist);

  if (items.length === 0) {
    return (
      <EmptyState
        title="Your wishlist is empty"
        description="Save items while browsing to revisit them later."
        action={
          <Button asChild>
            <Link href="/shop">Browse Catalog</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {items.length} saved {items.length === 1 ? "item" : "items"}
        </p>
        <Button type="button" variant="ghost" size="sm" onClick={clearWishlist}>
          Clear wishlist
        </Button>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Card key={item.productId} className="flex flex-col justify-between">
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <StockBadge status={item.stockStatus} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${item.productName} from wishlist`}
                  onClick={() => removeItem(item.productId)}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                </Button>
              </div>
              <CardTitle className="text-lg">
                <Link href={`/shop/${item.productSlug}`} className="hover:underline">
                  {item.productName}
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">Price discussed on WhatsApp</p>
            </CardContent>
            <CardFooter>
              <Button asChild variant="outline" className="w-full">
                <Link href={`/shop/${item.productSlug}`}>Select variant</Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
