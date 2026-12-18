"use client";

import Link from "next/link";
import { Heart, Search, ShoppingBag, User } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { useWishlistStore } from "@/stores/wishlist-store";
import { Button } from "@/components/ui/button";

export function HeaderActions() {
  const cartCount = useCartStore((s) => s.items.reduce((sum, item) => sum + item.quantity, 0));
  const wishlistCount = useWishlistStore((s) => s.items.length);

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" asChild>
        <Link href="/search" aria-label="Search catalog">
          <Search className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Button>
      <Button variant="ghost" size="icon" className="relative" asChild>
        <Link href="/wishlist" aria-label={`Wishlist (${wishlistCount} items)`}>
          <Heart className="h-4 w-4" aria-hidden="true" />
          {wishlistCount > 0 && (
            <span className="tabular-nums absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {wishlistCount}
            </span>
          )}
        </Link>
      </Button>
      <Button variant="ghost" size="icon" asChild>
        <Link href="/account" aria-label="Customer account">
          <User className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Button>
      <Button variant="ghost" size="icon" className="relative" asChild>
        <Link href="/cart" aria-label={`Shopping cart (${cartCount} items)`}>
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          {cartCount > 0 && (
            <span className="tabular-nums absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {cartCount}
            </span>
          )}
        </Link>
      </Button>
    </div>
  );
}
